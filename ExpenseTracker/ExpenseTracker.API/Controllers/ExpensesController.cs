using System.Linq.Expressions;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using ExpenseTracker.API.Services;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

/// <summary>
/// GET /api/expenses supports optional filters: ?from=2026-01-01&amp;to=2026-01-31&amp;categoryId=1&amp;currencyId=1&amp;tagId=2&amp;search=coffee
/// </summary>
public class ExpensesController(AppDbContext db, BudgetAlertService budgetAlerts)
    : UserResourceController<Expense, ExpenseInput, ExpenseDto>(db)
{
    protected override Expression<Func<Expense, ExpenseDto>> ToDto => e => new ExpenseDto(
        e.Id, e.Amount, e.Date, e.Description,
        e.CategoryId, e.Category.Name, e.Category.Color,
        e.CurrencyId, e.Currency.Code, e.Currency.Symbol,
        e.PaymentMethodId, e.PaymentMethod != null ? e.PaymentMethod.Name : null,
        e.RecurringExpenseId,
        e.Tags.OrderBy(t => t.Name).Select(t => new TagRef(t.Id, t.Name)).ToList(),
        e.CreatedAt);

    protected override IQueryable<Expense> Sort(IQueryable<Expense> query) =>
        query.OrderByDescending(e => e.Date).ThenByDescending(e => e.Id);

    protected override IQueryable<Expense> Filter(IQueryable<Expense> query)
    {
        var q = Request.Query;
        if (DateOnly.TryParse(q["from"], out var from)) query = query.Where(e => e.Date >= from);
        if (DateOnly.TryParse(q["to"], out var to)) query = query.Where(e => e.Date <= to);
        if (int.TryParse(q["categoryId"], out var categoryId)) query = query.Where(e => e.CategoryId == categoryId);
        if (int.TryParse(q["currencyId"], out var currencyId)) query = query.Where(e => e.CurrencyId == currencyId);
        if (int.TryParse(q["tagId"], out var tagId)) query = query.Where(e => e.Tags.Any(t => t.Id == tagId));
        if (q["search"].ToString() is { Length: > 0 } search)
        {
            // Case-insensitive "contains". Escape LIKE wildcards so "50%" searches for a literal percent sign.
            var pattern = "%" + search.Replace(@"\", @"\\").Replace("%", @"\%").Replace("_", @"\_") + "%";
            query = query.Where(e => (e.Description != null && EF.Functions.ILike(e.Description, pattern, @"\"))
                                     || EF.Functions.ILike(e.Category.Name, pattern, @"\"));
        }
        return query;
    }

    protected override Task<Expense?> FindForUpdateAsync(int id) =>
        Owned().Include(e => e.Tags).FirstOrDefaultAsync(e => e.Id == id);

    protected override async Task<(string Field, string Message)?> ApplyAsync(Expense entity, ExpenseInput input)
    {
        if (await CheckCategory(input.CategoryId!.Value) is { } c) return c;
        if (await CheckCurrency(input.CurrencyId!.Value) is { } cur) return cur;
        if (input.PaymentMethodId is { } pm && !await Db.PaymentMethods.AnyAsync(p => p.Id == pm && p.UserId == UserId))
        {
            return ("paymentMethodId", "Unknown payment method.");
        }

        var tagIds = input.TagIds?.Distinct().ToList() ?? [];
        var tags = await Db.Tags.Where(t => t.UserId == UserId && tagIds.Contains(t.Id)).ToListAsync();
        if (tags.Count != tagIds.Count) return ("tagIds", "One or more tags don't exist.");

        entity.Amount = input.Amount!.Value;
        entity.Date = input.Date!.Value;
        entity.Description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim();
        entity.CategoryId = input.CategoryId.Value;
        entity.CurrencyId = input.CurrencyId.Value;
        entity.PaymentMethodId = input.PaymentMethodId;
        entity.Tags = tags;
        return null;
    }

    protected override Task AfterSaveAsync(Expense entity) =>
        budgetAlerts.CheckAsync(entity.UserId, entity.CategoryId, entity.CurrencyId, entity.Date);
}
