using ExpenseTracker.API.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Data;

public static class Roles
{
    public const string User = "User";
    public const string Admin = "Admin";
}

public static class SeedData
{
    /// <summary>Static reference data that ships with every database (part of the migrations).</summary>
    public static void Apply(ModelBuilder b)
    {
        b.Entity<IdentityRole>().HasData(
            new IdentityRole { Id = "3f1c8a52-6d0e-4c1b-9b8e-2a7d4f6e1c01", Name = Roles.User, NormalizedName = "USER", ConcurrencyStamp = "3f1c8a52-6d0e-4c1b-9b8e-2a7d4f6e1c01" },
            new IdentityRole { Id = "8b2e7d14-1f3a-4e5c-a6d9-0c4b3e2f1a02", Name = Roles.Admin, NormalizedName = "ADMIN", ConcurrencyStamp = "8b2e7d14-1f3a-4e5c-a6d9-0c4b3e2f1a02" });

        b.Entity<Category>().HasData(
            new Category { Id = 1, Name = "Food & Dining", Color = "#f97316" },
            new Category { Id = 2, Name = "Transport", Color = "#0ea5e9" },
            new Category { Id = 3, Name = "Housing", Color = "#8b5cf6" },
            new Category { Id = 4, Name = "Utilities", Color = "#14b8a6" },
            new Category { Id = 5, Name = "Entertainment", Color = "#ec4899" },
            new Category { Id = 6, Name = "Shopping", Color = "#eab308" },
            new Category { Id = 7, Name = "Health", Color = "#ef4444" },
            new Category { Id = 8, Name = "Education", Color = "#6366f1" },
            new Category { Id = 9, Name = "Travel", Color = "#22c55e" },
            new Category { Id = 10, Name = "Other", Color = "#64748b" });

        b.Entity<Currency>().HasData(
            new Currency { Id = 1, Code = "EUR", Name = "Euro", Symbol = "€" },
            new Currency { Id = 2, Code = "USD", Name = "US Dollar", Symbol = "$" },
            new Currency { Id = 3, Code = "GBP", Name = "British Pound", Symbol = "£" },
            new Currency { Id = 4, Code = "CHF", Name = "Swiss Franc", Symbol = "CHF" },
            new Currency { Id = 5, Code = "ALL", Name = "Albanian Lek", Symbol = "L" },
            new Currency { Id = 6, Code = "MKD", Name = "Macedonian Denar", Symbol = "ден" });
    }

    /// <summary>
    /// Creates the first admin account from configuration (Seed:AdminEmail / Seed:AdminPassword),
    /// so nobody has to be promoted by hand in the database. Does nothing if not configured.
    /// </summary>
    public static async Task EnsureAdminAsync(IServiceProvider services, IConfiguration config, ILogger logger)
    {
        var email = config["Seed:AdminEmail"];
        var password = config["Seed:AdminPassword"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password)) return;

        var users = services.GetRequiredService<UserManager<IdentityUser>>();
        var user = await users.FindByEmailAsync(email);
        if (user is null)
        {
            user = new IdentityUser { UserName = config["Seed:AdminUserName"] ?? "admin", Email = email, EmailConfirmed = true };
            var created = await users.CreateAsync(user, password);
            if (!created.Succeeded)
            {
                logger.LogWarning("Could not create seed admin: {Errors}", string.Join("; ", created.Errors.Select(e => e.Description)));
                return;
            }
            logger.LogInformation("Created seed admin account {Email}", email);
        }

        foreach (var role in new[] { Roles.User, Roles.Admin })
        {
            if (!await users.IsInRoleAsync(user, role)) await users.AddToRoleAsync(user, role);
        }
    }
}
