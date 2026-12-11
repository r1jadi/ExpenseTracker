using System.Linq.Expressions;
using ExpenseTracker.API.Contracts;
using ExpenseTracker.API.Data;
using ExpenseTracker.API.Domain;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Controllers;

public class TagsController(AppDbContext db) : UserResourceController<Tag, TagInput, TagDto>(db)
{
    protected override Expression<Func<Tag, TagDto>> ToDto => t => new TagDto(t.Id, t.Name, t.Expenses.Count);

    protected override IQueryable<Tag> Sort(IQueryable<Tag> query) => query.OrderBy(t => t.Name);

    protected override async Task<(string Field, string Message)?> ApplyAsync(Tag entity, TagInput input)
    {
        var name = input.Name.Trim();
        if (await Owned().AnyAsync(t => t.Id != entity.Id && t.Name == name)) return ("name", "You already have a tag with this name.");

        entity.Name = name;
        return null;
    }

    // Untag expenses first: SQL Server can't cascade this link from both sides.
    protected override Task BeforeDeleteAsync(Tag entity) =>
        Db.Set<Dictionary<string, object>>("ExpenseTags")
            .Where(j => EF.Property<int>(j, "TagId") == entity.Id)
            .ExecuteDeleteAsync();
}
