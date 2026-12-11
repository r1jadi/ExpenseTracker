using System.Linq.Expressions;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

[Microsoft.AspNetCore.Mvc.Route("api/payment-methods")]
public class PaymentMethodsController(AppDbContext db)
    : UserResourceController<PaymentMethod, PaymentMethodInput, PaymentMethodDto>(db)
{
    protected override Expression<Func<PaymentMethod, PaymentMethodDto>> ToDto =>
        p => new PaymentMethodDto(p.Id, p.Name, p.Type, p.Details);

    protected override IQueryable<PaymentMethod> Sort(IQueryable<PaymentMethod> query) => query.OrderBy(p => p.Name);

    protected override Task<(string Field, string Message)?> ApplyAsync(PaymentMethod entity, PaymentMethodInput input)
    {
        entity.Name = input.Name.Trim();
        entity.Type = input.Type!.Value;
        entity.Details = string.IsNullOrWhiteSpace(input.Details) ? null : input.Details.Trim();
        return Task.FromResult<(string, string)?>(null);
    }
}
