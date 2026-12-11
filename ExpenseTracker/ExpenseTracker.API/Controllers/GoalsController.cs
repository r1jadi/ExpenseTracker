using System.Linq.Expressions;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

public class GoalsController(AppDbContext db) : UserResourceController<Goal, GoalInput, GoalDto>(db)
{
    protected override Expression<Func<Goal, GoalDto>> ToDto => g => new GoalDto(
        g.Id, g.Name, g.CurrencyId, g.Currency.Code, g.Currency.Symbol, g.TargetAmount, g.SavedAmount, g.DueDate);

    protected override IQueryable<Goal> Sort(IQueryable<Goal> query) =>
        query.OrderBy(g => g.DueDate == null).ThenBy(g => g.DueDate).ThenBy(g => g.Name);

    protected override async Task<(string Field, string Message)?> ApplyAsync(Goal entity, GoalInput input)
    {
        if (await CheckCurrency(input.CurrencyId!.Value) is { } error) return error;

        entity.Name = input.Name.Trim();
        entity.CurrencyId = input.CurrencyId.Value;
        entity.TargetAmount = input.TargetAmount!.Value;
        entity.SavedAmount = input.SavedAmount;
        entity.DueDate = input.DueDate;
        return null;
    }

    /// <summary>Adds (or with a negative amount, withdraws) money from a goal.</summary>
    [HttpPost("{id:int}/contribute")]
    public async Task<ActionResult<GoalDto>> Contribute(int id, ContributionInput input)
    {
        var goal = await Owned().FirstOrDefaultAsync(g => g.Id == id);
        if (goal is null) return NotFound();

        var newAmount = goal.SavedAmount + input.Amount!.Value;
        if (newAmount < 0) return this.ValidationError("amount", "You can't withdraw more than is saved.");

        goal.SavedAmount = newAmount;
        await Db.SaveChangesAsync();
        return await Owned().Where(g => g.Id == id).Select(ToDto).FirstAsync();
    }
}
