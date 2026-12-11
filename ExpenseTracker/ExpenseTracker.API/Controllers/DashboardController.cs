using ExpenseTracker.API.Auth;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

public record CategoryTotal(int CategoryId, string Name, string Color, decimal Total);
public record MonthTotal(string Month, decimal Income, decimal Expenses);
public record ActivityItem(string Kind, int Id, DateOnly Date, string Title, string? Subtitle, decimal Amount, string? Color);
public record UpcomingItem(string Kind, int Id, string Name, DateOnly Date, decimal Amount, string CurrencySymbol);

public record DashboardDto(
    CurrencyDto Currency,
    IReadOnlyList<CurrencyDto> AvailableCurrencies,
    string Month,
    decimal TotalIncome,
    decimal TotalExpenses,
    decimal PreviousMonthExpenses,
    IReadOnlyList<CategoryTotal> ByCategory,
    IReadOnlyList<MonthTotal> Trend,
    IReadOnlyList<ActivityItem> Recent,
    IReadOnlyList<UpcomingItem> Upcoming);

/// <summary>
/// Everything the home screen needs in one call. Amounts are never added across currencies
/// (there's no exchange-rate source), so the dashboard is shown for one currency at a time.
/// </summary>
[ApiController]
[Authorize]
[Route("api/dashboard")]
public class DashboardController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    /// <param name="currencyId">Defaults to the user's default currency, then their most used one.</param>
    /// <param name="month">Format yyyy-MM. Defaults to the current month.</param>
    [HttpGet]
    public async Task<ActionResult<DashboardDto>> Get([FromQuery] int? currencyId, [FromQuery] string? month)
    {
        var userId = User.GetUserId();
        var today = DateOnly.FromDateTime(clock.GetLocalNow().DateTime);

        var monthStart = new DateOnly(today.Year, today.Month, 1);
        if (!string.IsNullOrEmpty(month))
        {
            if (!DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", out monthStart))
            {
                return this.ValidationError("month", "Use the format yyyy-MM.");
            }
        }
        var monthEnd = monthStart.AddMonths(1).AddDays(-1);

        var expenses = db.Expenses.Where(e => e.UserId == userId);
        var incomes = db.Incomes.Where(i => i.UserId == userId);

        // Currencies this user actually has data in (for the currency switcher).
        var usedIds = await expenses.Select(e => e.CurrencyId).Union(incomes.Select(i => i.CurrencyId)).ToListAsync();
        var available = await db.Currencies.Where(c => usedIds.Contains(c.Id)).OrderBy(c => c.Code)
            .Select(c => new CurrencyDto(c.Id, c.Code, c.Name, c.Symbol)).ToListAsync();

        var resolvedId = currencyId
            ?? (await db.UserSettings.Where(s => s.UserId == userId).Select(s => s.DefaultCurrencyId).FirstOrDefaultAsync())
            ?? (await expenses.GroupBy(e => e.CurrencyId).OrderByDescending(g => g.Count()).Select(g => (int?)g.Key).FirstOrDefaultAsync())
            ?? await db.Currencies.OrderBy(c => c.Id).Select(c => c.Id).FirstAsync();

        var currency = await db.Currencies.Where(c => c.Id == resolvedId)
            .Select(c => new CurrencyDto(c.Id, c.Code, c.Name, c.Symbol)).FirstOrDefaultAsync();
        if (currency is null) return this.ValidationError("currencyId", "Unknown currency.");
        if (!available.Any(c => c.Id == currency.Id)) available.Insert(0, currency);

        var exp = expenses.Where(e => e.CurrencyId == resolvedId);
        var inc = incomes.Where(i => i.CurrencyId == resolvedId);

        var totalExpenses = await exp.Where(e => e.Date >= monthStart && e.Date <= monthEnd).SumAsync(e => (decimal?)e.Amount) ?? 0;
        var totalIncome = await inc.Where(i => i.Date >= monthStart && i.Date <= monthEnd).SumAsync(i => (decimal?)i.Amount) ?? 0;
        var prevStart = monthStart.AddMonths(-1);
        var previousExpenses = await exp.Where(e => e.Date >= prevStart && e.Date < monthStart).SumAsync(e => (decimal?)e.Amount) ?? 0;

        var byCategory = await exp.Where(e => e.Date >= monthStart && e.Date <= monthEnd)
            .GroupBy(e => new { e.CategoryId, e.Category.Name, e.Category.Color })
            .OrderByDescending(g => g.Sum(e => e.Amount))
            .Select(g => new CategoryTotal(g.Key.CategoryId, g.Key.Name, g.Key.Color, g.Sum(e => e.Amount)))
            .ToListAsync();

        // Six-month trend ending with the selected month.
        var trendStart = monthStart.AddMonths(-5);
        var expenseByMonth = await exp.Where(e => e.Date >= trendStart && e.Date <= monthEnd)
            .GroupBy(e => new { e.Date.Year, e.Date.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Total = g.Sum(e => e.Amount) }).ToListAsync();
        var incomeByMonth = await inc.Where(i => i.Date >= trendStart && i.Date <= monthEnd)
            .GroupBy(i => new { i.Date.Year, i.Date.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Total = g.Sum(i => i.Amount) }).ToListAsync();
        var trend = Enumerable.Range(0, 6).Select(n =>
        {
            var m = trendStart.AddMonths(n);
            return new MonthTotal(
                $"{m.Year:D4}-{m.Month:D2}",
                incomeByMonth.FirstOrDefault(x => x.Year == m.Year && x.Month == m.Month)?.Total ?? 0,
                expenseByMonth.FirstOrDefault(x => x.Year == m.Year && x.Month == m.Month)?.Total ?? 0);
        }).ToList();

        var recentExpenses = await exp.OrderByDescending(e => e.Date).ThenByDescending(e => e.Id).Take(8)
            .Select(e => new ActivityItem("expense", e.Id, e.Date, e.Description ?? e.Category.Name, e.Category.Name, -e.Amount, e.Category.Color))
            .ToListAsync();
        var recentIncomes = await inc.OrderByDescending(i => i.Date).ThenByDescending(i => i.Id).Take(8)
            .Select(i => new ActivityItem("income", i.Id, i.Date, i.Source, i.Description, i.Amount, null))
            .ToListAsync();
        var recent = recentExpenses.Concat(recentIncomes).OrderByDescending(a => a.Date).ThenBy(a => a.Kind).Take(8).ToList();

        var horizon = today.AddDays(30);
        var upcomingSubs = await db.Subscriptions
            .Where(s => s.UserId == userId && s.IsActive && s.NextRenewalDate <= horizon)
            .Select(s => new UpcomingItem("subscription", s.Id, s.ServiceName, s.NextRenewalDate, s.Cost, s.Currency.Symbol))
            .ToListAsync();
        var upcomingRecurring = await db.RecurringExpenses
            .Where(r => r.UserId == userId && r.IsActive && r.NextDueDate <= horizon)
            .Select(r => new UpcomingItem("recurring", r.Id, r.Description, r.NextDueDate, r.Amount, r.Currency.Symbol))
            .ToListAsync();
        var upcoming = upcomingSubs.Concat(upcomingRecurring).OrderBy(u => u.Date).Take(8).ToList();

        return new DashboardDto(currency, available, $"{monthStart.Year:D4}-{monthStart.Month:D2}",
            totalIncome, totalExpenses, previousExpenses, byCategory, trend, recent, upcoming);
    }
}
