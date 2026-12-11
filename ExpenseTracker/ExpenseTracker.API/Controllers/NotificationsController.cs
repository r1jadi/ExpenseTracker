using ExpenseTracker.API.Auth;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

/// <summary>Notifications are created by the app (budget alerts, recurring expenses, renewals); users read and dismiss them.</summary>
[ApiController]
[Authorize]
[Route("api/notifications")]
public class NotificationsController(AppDbContext db) : ControllerBase
{
    private IQueryable<Notification> Mine => db.Notifications.Where(n => n.UserId == User.GetUserId());

    [HttpGet]
    public Task<List<NotificationDto>> GetAll([FromQuery] bool unreadOnly = false) =>
        Mine.Where(n => !unreadOnly || !n.IsRead)
            .OrderByDescending(n => n.CreatedAt).ThenByDescending(n => n.Id)
            .Take(100)
            .Select(n => new NotificationDto(n.Id, n.Message, n.Type, n.IsRead, n.CreatedAt))
            .ToListAsync();

    [HttpPost("{id:int}/read")]
    public async Task<IActionResult> MarkRead(int id)
    {
        var updated = await Mine.Where(n => n.Id == id).ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true));
        return updated == 0 ? NotFound() : NoContent();
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllRead()
    {
        await Mine.Where(n => !n.IsRead).ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true));
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var deleted = await Mine.Where(n => n.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? NotFound() : NoContent();
    }
}

[ApiController]
[Authorize]
[Route("api/settings")]
public class SettingsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<SettingsDto> Get()
    {
        var settings = await db.UserSettings.FindAsync(User.GetUserId());
        return new SettingsDto(settings?.DefaultCurrencyId);
    }

    [HttpPut]
    public async Task<ActionResult<SettingsDto>> Update(SettingsInput input)
    {
        if (input.DefaultCurrencyId is { } id && !await db.Currencies.AnyAsync(c => c.Id == id))
        {
            return this.ValidationError("defaultCurrencyId", "Unknown currency.");
        }

        var userId = User.GetUserId();
        var settings = await db.UserSettings.FindAsync(userId);
        if (settings is null)
        {
            settings = new UserSettings { UserId = userId };
            db.UserSettings.Add(settings);
        }
        settings.DefaultCurrencyId = input.DefaultCurrencyId;
        await db.SaveChangesAsync();
        return new SettingsDto(settings.DefaultCurrencyId);
    }
}
