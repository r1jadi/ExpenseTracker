using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

/// <summary>Categories are shared by everyone. Any signed-in user can read them; only admins can change them.</summary>
[ApiController]
[Authorize]
[Route("api/categories")]
public class CategoriesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public Task<List<CategoryDto>> GetAll() =>
        db.Categories.OrderBy(c => c.Name).Select(c => new CategoryDto(c.Id, c.Name, c.Description, c.Color)).ToListAsync();

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CategoryDto>> Create(CategoryInput input)
    {
        if (await db.Categories.AnyAsync(c => c.Name.ToLower() == input.Name.Trim().ToLower())) return this.ValidationError("name", "A category with this name already exists.");

        var category = new Category { Name = input.Name.Trim(), Description = input.Description, Color = input.Color.ToLowerInvariant() };
        db.Categories.Add(category);
        await db.SaveChangesAsync();
        return Created($"/api/categories/{category.Id}", new CategoryDto(category.Id, category.Name, category.Description, category.Color));
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CategoryDto>> Update(int id, CategoryInput input)
    {
        var category = await db.Categories.FindAsync(id);
        if (category is null) return NotFound();
        if (await db.Categories.AnyAsync(c => c.Id != id && c.Name.ToLower() == input.Name.Trim().ToLower())) return this.ValidationError("name", "A category with this name already exists.");

        category.Name = input.Name.Trim();
        category.Description = input.Description;
        category.Color = input.Color.ToLowerInvariant();
        await db.SaveChangesAsync();
        return new CategoryDto(category.Id, category.Name, category.Description, category.Color);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(int id)
    {
        var category = await db.Categories.FindAsync(id);
        if (category is null) return NotFound();

        var inUse = await db.Expenses.AnyAsync(e => e.CategoryId == id)
                 || await db.Budgets.AnyAsync(b => b.CategoryId == id)
                 || await db.RecurringExpenses.AnyAsync(r => r.CategoryId == id);
        if (inUse) return Problem(statusCode: StatusCodes.Status409Conflict, title: "This category is used by existing expenses or budgets and can't be deleted.");

        db.Categories.Remove(category);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

/// <summary>Currencies are shared by everyone. Any signed-in user can read them; only admins can change them.</summary>
[ApiController]
[Authorize]
[Route("api/currencies")]
public class CurrenciesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public Task<List<CurrencyDto>> GetAll() =>
        db.Currencies.OrderBy(c => c.Code).Select(c => new CurrencyDto(c.Id, c.Code, c.Name, c.Symbol)).ToListAsync();

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CurrencyDto>> Create(CurrencyInput input)
    {
        var code = input.Code.ToUpperInvariant();
        if (await db.Currencies.AnyAsync(c => c.Code == code)) return this.ValidationError("code", "This currency already exists.");

        var currency = new Currency { Code = code, Name = input.Name.Trim(), Symbol = input.Symbol.Trim() };
        db.Currencies.Add(currency);
        await db.SaveChangesAsync();
        return Created($"/api/currencies/{currency.Id}", new CurrencyDto(currency.Id, currency.Code, currency.Name, currency.Symbol));
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CurrencyDto>> Update(int id, CurrencyInput input)
    {
        var currency = await db.Currencies.FindAsync(id);
        if (currency is null) return NotFound();
        var code = input.Code.ToUpperInvariant();
        if (await db.Currencies.AnyAsync(c => c.Id != id && c.Code == code)) return this.ValidationError("code", "This currency already exists.");

        currency.Code = code;
        currency.Name = input.Name.Trim();
        currency.Symbol = input.Symbol.Trim();
        await db.SaveChangesAsync();
        return new CurrencyDto(currency.Id, currency.Code, currency.Name, currency.Symbol);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(int id)
    {
        var currency = await db.Currencies.FindAsync(id);
        if (currency is null) return NotFound();

        var inUse = await db.Expenses.AnyAsync(e => e.CurrencyId == id)
                 || await db.Incomes.AnyAsync(e => e.CurrencyId == id)
                 || await db.Budgets.AnyAsync(e => e.CurrencyId == id)
                 || await db.Goals.AnyAsync(e => e.CurrencyId == id)
                 || await db.Subscriptions.AnyAsync(e => e.CurrencyId == id)
                 || await db.RecurringExpenses.AnyAsync(e => e.CurrencyId == id);
        if (inUse) return Problem(statusCode: StatusCodes.Status409Conflict, title: "This currency is in use and can't be deleted.");

        db.Currencies.Remove(currency);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
