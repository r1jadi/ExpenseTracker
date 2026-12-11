using System.Linq.Expressions;
using ExpenseTracker.API.Auth;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

/// <summary>
/// Standard list/get/create/update/delete endpoints for data that belongs to the signed-in user.
/// The user id always comes from the token, never from the request body, so one user can never
/// read or change another user's rows.
/// </summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public abstract class UserResourceController<TEntity, TInput, TDto>(AppDbContext db) : ControllerBase
    where TEntity : class, IEntity, IUserOwned, new()
    where TInput : class
{
    protected AppDbContext Db { get; } = db;
    protected string UserId => User.GetUserId();

    /// <summary>How to turn an entity into its response DTO. Runs inside the SQL query.</summary>
    protected abstract Expression<Func<TEntity, TDto>> ToDto { get; }

    /// <summary>Copies the input onto the entity. Return an error message to reject the request with 400.</summary>
    protected abstract Task<(string Field, string Message)?> ApplyAsync(TEntity entity, TInput input);

    protected virtual IQueryable<TEntity> Owned() => Db.Set<TEntity>().Where(e => e.UserId == UserId);

    protected virtual IQueryable<TEntity> Sort(IQueryable<TEntity> query) => query.OrderByDescending(e => e.Id);

    /// <summary>Optional filtering hook for the list endpoint (query string is available via Request.Query).</summary>
    protected virtual IQueryable<TEntity> Filter(IQueryable<TEntity> query) => query;

    /// <summary>Loads an entity for editing (override to Include navigation collections).</summary>
    protected virtual Task<TEntity?> FindForUpdateAsync(int id) => Owned().FirstOrDefaultAsync(e => e.Id == id);

    protected virtual Task AfterSaveAsync(TEntity entity) => Task.CompletedTask;

    protected virtual Task BeforeDeleteAsync(TEntity entity) => Task.CompletedTask;

    [HttpGet]
    public virtual async Task<ActionResult<List<TDto>>> GetAll() =>
        await Sort(Filter(Owned())).AsNoTracking().Select(ToDto).ToListAsync();

    [HttpGet("{id:int}")]
    public async Task<ActionResult<TDto>> Get(int id)
    {
        var dto = await Owned().Where(e => e.Id == id).Select(ToDto).FirstOrDefaultAsync();
        return dto is null ? NotFound() : dto;
    }

    [HttpPost]
    public async Task<ActionResult<TDto>> Create(TInput input)
    {
        var entity = new TEntity { UserId = UserId };
        if (await ApplyAsync(entity, input) is { } error) return this.ValidationError(error.Field, error.Message);

        Db.Add(entity);
        await Db.SaveChangesAsync();
        await AfterSaveAsync(entity);

        var dto = await Owned().Where(e => e.Id == entity.Id).Select(ToDto).FirstAsync();
        return CreatedAtAction(nameof(Get), new { id = entity.Id }, dto);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<TDto>> Update(int id, TInput input)
    {
        var entity = await FindForUpdateAsync(id);
        if (entity is null) return NotFound();
        if (await ApplyAsync(entity, input) is { } error) return this.ValidationError(error.Field, error.Message);

        await Db.SaveChangesAsync();
        await AfterSaveAsync(entity);

        return await Owned().Where(e => e.Id == id).Select(ToDto).FirstAsync();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var entity = await FindForUpdateAsync(id);
        if (entity is null) return NotFound();

        await BeforeDeleteAsync(entity);
        Db.Remove(entity);
        await Db.SaveChangesAsync();
        return NoContent();
    }

    // ----- helpers shared by the concrete controllers -----

    protected async Task<(string, string)?> CheckCategory(int categoryId) =>
        await Db.Categories.AnyAsync(c => c.Id == categoryId) ? null : ("categoryId", "Unknown category.");

    protected async Task<(string, string)?> CheckCurrency(int currencyId) =>
        await Db.Currencies.AnyAsync(c => c.Id == currencyId) ? null : ("currencyId", "Unknown currency.");
}
