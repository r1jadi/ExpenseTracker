using System.Linq.Expressions;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;

namespace ExpenseTracker.API.Controllers;

public class SubscriptionsController(AppDbContext db)
    : UserResourceController<Subscription, SubscriptionInput, SubscriptionDto>(db)
{
    protected override Expression<Func<Subscription, SubscriptionDto>> ToDto => s => new SubscriptionDto(
        s.Id, s.ServiceName, s.CurrencyId, s.Currency.Code, s.Currency.Symbol,
        s.Cost, s.BillingCycle, s.NextRenewalDate, s.IsActive);

    protected override IQueryable<Subscription> Sort(IQueryable<Subscription> query) =>
        query.OrderByDescending(s => s.IsActive).ThenBy(s => s.NextRenewalDate);

    protected override async Task<(string Field, string Message)?> ApplyAsync(Subscription entity, SubscriptionInput input)
    {
        if (await CheckCurrency(input.CurrencyId!.Value) is { } error) return error;

        entity.ServiceName = input.ServiceName.Trim();
        entity.CurrencyId = input.CurrencyId.Value;
        entity.Cost = input.Cost!.Value;
        entity.BillingCycle = input.BillingCycle!.Value;
        entity.NextRenewalDate = input.NextRenewalDate!.Value;
        entity.IsActive = input.IsActive;
        return null;
    }
}
