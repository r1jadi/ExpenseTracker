using System.Globalization;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Services;

/// <summary>
/// Does the scheduled work:
///  - turns due recurring expenses into real expenses and moves their next due date forward,
///  - rolls subscription renewal dates forward and reminds users a few days before a renewal.
/// </summary>
public class RecurringProcessor(AppDbContext db, BudgetAlertService budgetAlerts, ILogger<RecurringProcessor> logger)
{
    /// <summary>Safety cap so a template that's years overdue doesn't create thousands of rows at once.</summary>
    private const int MaxCatchUpPerRun = 24;
    private const int ReminderDays = 3;

    public async Task RunAsync(DateOnly today, CancellationToken ct = default)
    {
        await ProcessRecurringExpenses(today, ct);
        await ProcessSubscriptions(today, ct);
    }

    private async Task ProcessRecurringExpenses(DateOnly today, CancellationToken ct)
    {
        var due = await db.RecurringExpenses
            .Where(r => r.IsActive && r.NextDueDate <= today)
            .Include(r => r.Currency)
            .ToListAsync(ct);

        var created = new List<Expense>();
        foreach (var template in due)
        {
            var count = 0;
            while (template.NextDueDate <= today && count < MaxCatchUpPerRun)
            {
                var expense = new Expense
                {
                    UserId = template.UserId,
                    CategoryId = template.CategoryId,
                    CurrencyId = template.CurrencyId,
                    RecurringExpenseId = template.Id,
                    Amount = template.Amount,
                    Date = template.NextDueDate,
                    Description = template.Description,
                };
                db.Expenses.Add(expense);
                created.Add(expense);
                template.NextDueDate = DateMath.Advance(template.NextDueDate, template.Interval);
                count++;
            }

            db.Notifications.Add(new Notification
            {
                UserId = template.UserId,
                Type = NotificationType.Info,
                Message = count == 1
                    ? $"Added recurring expense \"{template.Description}\" ({BudgetAlertService.Money(template.Amount, template.Currency)})."
                    : $"Added {count} entries for recurring expense \"{template.Description}\".",
            });
        }

        if (due.Count == 0) return;
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Created {Count} expenses from {Templates} recurring templates", created.Count, due.Count);

        foreach (var group in created.GroupBy(e => (e.UserId, e.CategoryId, e.CurrencyId)))
        {
            await budgetAlerts.CheckAsync(group.Key.UserId, group.Key.CategoryId, group.Key.CurrencyId, group.Max(e => e.Date));
        }
    }

    private async Task ProcessSubscriptions(DateOnly today, CancellationToken ct)
    {
        var reminderHorizon = today.AddDays(ReminderDays);
        var subscriptions = await db.Subscriptions
            .Where(s => s.IsActive && s.NextRenewalDate <= reminderHorizon)
            .Include(s => s.Currency)
            .ToListAsync(ct);

        foreach (var sub in subscriptions)
        {
            if (sub.NextRenewalDate <= today)
            {
                db.Notifications.Add(new Notification
                {
                    UserId = sub.UserId,
                    Type = NotificationType.Info,
                    Message = $"\"{sub.ServiceName}\" renewed ({BudgetAlertService.Money(sub.Cost, sub.Currency)}).",
                });
                while (sub.NextRenewalDate <= today) sub.NextRenewalDate = DateMath.Advance(sub.NextRenewalDate, sub.BillingCycle);
            }

            if (sub.NextRenewalDate <= reminderHorizon)
            {
                var message = $"\"{sub.ServiceName}\" renews on {sub.NextRenewalDate.ToString("d MMM yyyy", CultureInfo.InvariantCulture)} " +
                              $"({BudgetAlertService.Money(sub.Cost, sub.Currency)}).";
                var alreadyReminded = await db.Notifications.AnyAsync(n => n.UserId == sub.UserId && n.Message == message, ct)
                                      || db.Notifications.Local.Any(n => n.UserId == sub.UserId && n.Message == message);
                if (!alreadyReminded)
                {
                    db.Notifications.Add(new Notification { UserId = sub.UserId, Type = NotificationType.Reminder, Message = message });
                }
            }
        }

        await db.SaveChangesAsync(ct);
    }
}

/// <summary>Runs <see cref="RecurringProcessor"/> at startup and then every hour.</summary>
public class RecurringBackgroundService(IServiceScopeFactory scopes, TimeProvider clock, ILogger<RecurringBackgroundService> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1), clock);
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var processor = scope.ServiceProvider.GetRequiredService<RecurringProcessor>();
                await processor.RunAsync(DateOnly.FromDateTime(clock.GetLocalNow().DateTime), stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Recurring job failed; will retry next hour");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
