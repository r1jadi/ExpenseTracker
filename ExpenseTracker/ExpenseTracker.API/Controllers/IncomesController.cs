using System.Linq.Expressions;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;

namespace ExpenseTracker.API.Controllers;

/// <summary>GET /api/incomes supports ?from=&amp;to=&amp;currencyId=</summary>
public class IncomesController(AppDbContext db) : UserResourceController<Income, IncomeInput, IncomeDto>(db)
{
    protected override Expression<Func<Income, IncomeDto>> ToDto => i => new IncomeDto(
        i.Id, i.Amount, i.Date, i.Source, i.Description,
        i.CurrencyId, i.Currency.Code, i.Currency.Symbol, i.CreatedAt);

    protected override IQueryable<Income> Sort(IQueryable<Income> query) =>
        query.OrderByDescending(i => i.Date).ThenByDescending(i => i.Id);

    protected override IQueryable<Income> Filter(IQueryable<Income> query)
    {
        var q = Request.Query;
        if (DateOnly.TryParse(q["from"], out var from)) query = query.Where(e => e.Date >= from);
        if (DateOnly.TryParse(q["to"], out var to)) query = query.Where(e => e.Date <= to);
        if (int.TryParse(q["currencyId"], out var currencyId)) query = query.Where(e => e.CurrencyId == currencyId);
        return query;
    }

    protected override async Task<(string Field, string Message)?> ApplyAsync(Income entity, IncomeInput input)
    {
        if (await CheckCurrency(input.CurrencyId!.Value) is { } error) return error;

        entity.Amount = input.Amount!.Value;
        entity.Date = input.Date!.Value;
        entity.Source = input.Source.Trim();
        entity.Description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim();
        entity.CurrencyId = input.CurrencyId.Value;
        return null;
    }
}
