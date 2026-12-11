using System.Globalization;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Services;

/// <summary>
/// After an expense is saved, checks the matching budgets and adds a notification when the user
/// reaches 80% of a budget or goes over it. Each alert is sent at most once per budget period.
/// </summary>
public class BudgetAlertService(AppDbContext db, TimeProvider clock)
{
    private const decimal WarningThreshold = 0.8m;

    public async Task CheckAsync(string userId, int categoryId, int currencyId, DateOnly expenseDate)
    {
        var today = DateOnly.FromDateTime(clock.GetLocalNow().DateTime);
        var budgets = await db.Budgets
            .Where(b => b.UserId == userId && b.CategoryId == categoryId && b.CurrencyId == currencyId)
            .Include(b => b.Category).Include(b => b.Currency)
            .ToListAsync();

        foreach (var budget in budgets)
        {
            var (start, end) = DateMath.PeriodContaining(today, budget.Period);
            if (expenseDate < start || expenseDate > end) continue; // only the current period matters

            var spent = await db.Expenses
                .Where(e => e.UserId == userId && e.CategoryId == categoryId && e.CurrencyId == currencyId && e.Date >= start && e.Date <= end)
                .SumAsync(e => (decimal?)e.Amount) ?? 0;

            var label = $"{budget.Period.ToString().ToLowerInvariant()} {budget.Category.Name} budget";
            var period = PeriodLabel(start, budget.Period);
            var amounts = $"{Money(spent, budget.Currency)} of {Money(budget.Limit, budget.Currency)}";

            if (spent > budget.Limit)
            {
                await NotifyOnce(userId, NotificationType.BudgetExceeded,
                    $"You're over your {label} for {period}", $"({amounts}).");
            }
            else if (spent >= budget.Limit * WarningThreshold)
            {
                await NotifyOnce(userId, NotificationType.BudgetWarning,
                    $"You're close to your {label} for {period}",
                    $"({amounts}, {Math.Floor(spent / budget.Limit * 100)}% used).");
            }
        }
    }

    private async Task NotifyOnce(string userId, NotificationType type, string key, string details)
    {
        var alreadySent = await db.Notifications.AnyAsync(n => n.UserId == userId && n.Type == type && n.Message.StartsWith(key));
        if (alreadySent) return;

        db.Notifications.Add(new Notification { UserId = userId, Type = type, Message = $"{key} {details}" });
        await db.SaveChangesAsync();
    }

    private static string PeriodLabel(DateOnly start, BudgetPeriod period) => period switch
    {
        BudgetPeriod.Weekly => "the week of " + start.ToString("d MMM yyyy", CultureInfo.InvariantCulture),
        BudgetPeriod.Yearly => start.Year.ToString(CultureInfo.InvariantCulture),
        _ => start.ToString("MMMM yyyy", CultureInfo.InvariantCulture),
    };

    public static string Money(decimal amount, Currency currency) =>
        currency.Symbol.Length == 1
            ? currency.Symbol + amount.ToString("N2", CultureInfo.InvariantCulture)
            : amount.ToString("N2", CultureInfo.InvariantCulture) + " " + currency.Symbol;
}
