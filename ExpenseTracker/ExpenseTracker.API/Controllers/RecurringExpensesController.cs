using System.Linq.Expressions;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

/// <summary>Templates that the background job turns into real expenses on their due date.</summary>
[Microsoft.AspNetCore.Mvc.Route("api/recurring-expenses")]
public class RecurringExpensesController(AppDbContext db)
    : UserResourceController<RecurringExpense, RecurringExpenseInput, RecurringExpenseDto>(db)
{
    protected override Expression<Func<RecurringExpense, RecurringExpenseDto>> ToDto => r => new RecurringExpenseDto(
        r.Id, r.Description, r.CategoryId, r.Category.Name,
        r.CurrencyId, r.Currency.Code, r.Currency.Symbol,
        r.Amount, r.Interval, r.NextDueDate, r.IsActive);

    protected override IQueryable<RecurringExpense> Sort(IQueryable<RecurringExpense> query) =>
        query.OrderByDescending(r => r.IsActive).ThenBy(r => r.NextDueDate);

    protected override async Task<(string Field, string Message)?> ApplyAsync(RecurringExpense entity, RecurringExpenseInput input)
    {
        if (await CheckCategory(input.CategoryId!.Value) is { } c) return c;
        if (await CheckCurrency(input.CurrencyId!.Value) is { } cur) return cur;

        entity.Description = input.Description.Trim();
        entity.CategoryId = input.CategoryId.Value;
        entity.CurrencyId = input.CurrencyId.Value;
        entity.Amount = input.Amount!.Value;
        entity.Interval = input.Interval!.Value;
        entity.NextDueDate = input.NextDueDate!.Value;
        entity.IsActive = input.IsActive;
        return null;
    }

    // Expenses already created from this template are kept; they just lose the link.
    protected override Task BeforeDeleteAsync(RecurringExpense entity) =>
        Db.Expenses.Where(e => e.RecurringExpenseId == entity.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(e => e.RecurringExpenseId, (int?)null));
}
