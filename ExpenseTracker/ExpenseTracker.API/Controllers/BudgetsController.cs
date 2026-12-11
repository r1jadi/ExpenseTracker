using System.Linq.Expressions;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

public class BudgetsController(AppDbContext db, TimeProvider clock)
    : UserResourceController<Budget, BudgetInput, BudgetDto>(db)
{
    /// <summary>Includes how much has been spent in the budget's current week / month / year.</summary>
    protected override Expression<Func<Budget, BudgetDto>> ToDto
    {
        get
        {
            var today = DateOnly.FromDateTime(clock.GetLocalNow().DateTime);
            var (weekStart, weekEnd) = DateMath.PeriodContaining(today, BudgetPeriod.Weekly);
            var (monthStart, monthEnd) = DateMath.PeriodContaining(today, BudgetPeriod.Monthly);
            var (yearStart, yearEnd) = DateMath.PeriodContaining(today, BudgetPeriod.Yearly);
            var expenses = Db.Expenses;

            return b => new BudgetDto(
                b.Id, b.CategoryId, b.Category.Name, b.Category.Color,
                b.CurrencyId, b.Currency.Code, b.Currency.Symbol,
                b.Limit, b.Period,
                expenses
                    .Where(e => e.UserId == b.UserId && e.CategoryId == b.CategoryId && e.CurrencyId == b.CurrencyId)
                    .Where(e => b.Period == BudgetPeriod.Weekly ? e.Date >= weekStart && e.Date <= weekEnd
                              : b.Period == BudgetPeriod.Yearly ? e.Date >= yearStart && e.Date <= yearEnd
                              : e.Date >= monthStart && e.Date <= monthEnd)
                    .Sum(e => (decimal?)e.Amount) ?? 0);
        }
    }

    protected override IQueryable<Budget> Sort(IQueryable<Budget> query) => query.OrderBy(b => b.Category.Name);

    protected override async Task<(string Field, string Message)?> ApplyAsync(Budget entity, BudgetInput input)
    {
        if (await CheckCategory(input.CategoryId!.Value) is { } c) return c;
        if (await CheckCurrency(input.CurrencyId!.Value) is { } cur) return cur;

        var duplicate = await Owned().AnyAsync(b => b.Id != entity.Id
            && b.CategoryId == input.CategoryId && b.CurrencyId == input.CurrencyId && b.Period == input.Period);
        if (duplicate) return ("categoryId", "You already have a budget for this category, currency and period.");

        entity.CategoryId = input.CategoryId.Value;
        entity.CurrencyId = input.CurrencyId.Value;
        entity.Limit = input.Limit!.Value;
        entity.Period = input.Period!.Value;
        return null;
    }
}
