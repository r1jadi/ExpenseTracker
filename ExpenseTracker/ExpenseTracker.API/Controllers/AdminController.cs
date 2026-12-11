using ExpenseTracker.API.Auth;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

[ApiController]
[Route("api/admin/users")]
[Authorize(Roles = Roles.Admin)]
public class AdminController(UserManager<IdentityUser> users, AppDbContext db) : ControllerBase
{
    private static readonly string[] KnownRoles = [Roles.User, Roles.Admin];

    [HttpGet]
    public async Task<List<AdminUserDto>> GetUsers()
    {
        var all = await users.Users.OrderBy(u => u.UserName).AsNoTracking().ToListAsync();

        // One query for all role memberships instead of one per user.
        var roleLookup = await (from ur in db.UserRoles
                                join r in db.Roles on ur.RoleId equals r.Id
                                select new { ur.UserId, r.Name }).ToListAsync();
        var rolesByUser = roleLookup.ToLookup(x => x.UserId, x => x.Name!);

        var now = DateTimeOffset.UtcNow;
        return all.Select(u => new AdminUserDto(
            u.Id, u.UserName ?? "", u.Email ?? "", [.. rolesByUser[u.Id]],
            u.LockoutEnd is { } end && end > now)).ToList();
    }

    [HttpPut("{id}/roles")]
    public async Task<IActionResult> SetRoles(string id, SetRolesRequest request)
    {
        var unknown = request.Roles.Except(KnownRoles).ToList();
        if (unknown.Count > 0) return this.ValidationError(nameof(request.Roles), $"Unknown role(s): {string.Join(", ", unknown)}");

        if (id == User.GetUserId() && !request.Roles.Contains(Roles.Admin))
        {
            return this.ValidationError(nameof(request.Roles), "You can't remove your own admin role.");
        }

        var user = await users.FindByIdAsync(id);
        if (user is null) return NotFound();

        var current = await users.GetRolesAsync(user);
        var wanted = request.Roles.Append(Roles.User).Distinct().ToList(); // everyone keeps the base role

        var removed = await users.RemoveFromRolesAsync(user, current.Except(wanted));
        if (!removed.Succeeded) return this.IdentityErrors(removed);
        var added = await users.AddToRolesAsync(user, wanted.Except(current));
        if (!added.Succeeded) return this.IdentityErrors(added);

        return NoContent();
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id)
    {
        if (id == User.GetUserId()) return this.ValidationError("id", "You can't delete your own account here.");

        var user = await users.FindByIdAsync(id);
        if (user is null) return NotFound();

        // Remove the user's data explicitly first. Some links (expense tags, payment methods) can't use
        // database cascades on SQL Server, so doing it in a transaction keeps things predictable.
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Expenses.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.Incomes.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.Budgets.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.Goals.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.Subscriptions.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.RecurringExpenses.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.PaymentMethods.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.Tags.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.Notifications.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.UserSettings.Where(x => x.UserId == id).ExecuteDeleteAsync();

        var result = await users.DeleteAsync(user);
        if (!result.Succeeded) return this.IdentityErrors(result);

        await tx.CommitAsync();
        return NoContent();
    }
}
