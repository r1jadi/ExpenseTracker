using ExpenseTracker.API.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.API.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options, TimeProvider? clock = null)
    : IdentityDbContext<IdentityUser>(options)
{
    public const string Schema = "app";

    private readonly TimeProvider _clock = clock ?? TimeProvider.System;

    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Currency> Currencies => Set<Currency>();
    public DbSet<Expense> Expenses => Set<Expense>();
    public DbSet<Income> Incomes => Set<Income>();
    public DbSet<Budget> Budgets => Set<Budget>();
    public DbSet<Goal> Goals => Set<Goal>();
    public DbSet<Subscription> Subscriptions => Set<Subscription>();
    public DbSet<RecurringExpense> RecurringExpenses => Set<RecurringExpense>();
    public DbSet<PaymentMethod> PaymentMethods => Set<PaymentMethod>();
    public DbSet<Tag> Tags => Set<Tag>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<UserSettings> UserSettings => Set<UserSettings>();

    protected override void ConfigureConventions(ModelConfigurationBuilder builder)
    {
        builder.Properties<decimal>().HavePrecision(18, 2);
        // All timestamps are stored in UTC; mark them as UTC when read back so JSON gets a trailing "Z".
        builder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
        // Store enums as readable strings ("Monthly") instead of numbers.
        builder.Properties<BudgetPeriod>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<RecurrenceInterval>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<PaymentMethodType>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<NotificationType>().HaveConversion<string>().HaveMaxLength(20);
    }

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);

        // Keep every table out of "public": Supabase exposes "public" through its auto-generated REST API,
        // and this app's data must only be reachable through our own API.
        b.HasDefaultSchema(Schema);

        b.Entity<Category>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(60);
            e.Property(x => x.Description).HasMaxLength(250);
            e.Property(x => x.Color).HasMaxLength(9);
            e.HasIndex(x => x.Name).IsUnique();
        });

        b.Entity<Currency>(e =>
        {
            e.Property(x => x.Code).HasMaxLength(3);
            e.Property(x => x.Name).HasMaxLength(60);
            e.Property(x => x.Symbol).HasMaxLength(8);
            e.HasIndex(x => x.Code).IsUnique();
        });

        // Every user-owned table: FK to AspNetUsers, cascade when the user is deleted, indexed by user.
        OwnedBy<Expense>(b);
        OwnedBy<Income>(b);
        OwnedBy<Budget>(b);
        OwnedBy<Goal>(b);
        OwnedBy<Subscription>(b);
        OwnedBy<RecurringExpense>(b);
        OwnedBy<PaymentMethod>(b);
        OwnedBy<Tag>(b);
        OwnedBy<Notification>(b);

        b.Entity<UserSettings>(e =>
        {
            e.HasKey(x => x.UserId);
            e.HasOne<IdentityUser>().WithOne().HasForeignKey<UserSettings>(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.DefaultCurrency).WithMany().OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<Expense>(e =>
        {
            e.Property(x => x.Description).HasMaxLength(250);
            e.HasIndex(x => new { x.UserId, x.Date });
            e.HasOne(x => x.Category).WithMany().OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Currency).WithMany().OnDelete(DeleteBehavior.Restrict);
            // Deleting a payment method or recurring template keeps the expenses; they just lose the link.
            e.HasOne(x => x.PaymentMethod).WithMany().OnDelete(DeleteBehavior.SetNull);
            e.HasOne(x => x.RecurringExpense).WithMany().OnDelete(DeleteBehavior.SetNull);
            e.HasMany(x => x.Tags).WithMany(t => t.Expenses).UsingEntity(
                "ExpenseTags",
                r => r.HasOne(typeof(Tag)).WithMany().HasForeignKey("TagId").OnDelete(DeleteBehavior.Cascade),
                l => l.HasOne(typeof(Expense)).WithMany().HasForeignKey("ExpenseId").OnDelete(DeleteBehavior.Cascade));
        });

        b.Entity<Income>(e =>
        {
            e.Property(x => x.Source).HasMaxLength(100);
            e.Property(x => x.Description).HasMaxLength(250);
            e.HasIndex(x => new { x.UserId, x.Date });
            e.HasOne(x => x.Currency).WithMany().OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Budget>(e =>
        {
            e.HasOne(x => x.Category).WithMany().OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Currency).WithMany().OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => new { x.UserId, x.CategoryId, x.CurrencyId, x.Period }).IsUnique();
        });

        b.Entity<Goal>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(100);
            e.HasOne(x => x.Currency).WithMany().OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Subscription>(e =>
        {
            e.Property(x => x.ServiceName).HasMaxLength(100);
            e.HasOne(x => x.Currency).WithMany().OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<RecurringExpense>(e =>
        {
            e.Property(x => x.Description).HasMaxLength(250);
            e.HasOne(x => x.Category).WithMany().OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Currency).WithMany().OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<PaymentMethod>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(60);
            e.Property(x => x.Details).HasMaxLength(120);
        });

        b.Entity<Tag>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(40);
            e.HasIndex(x => new { x.UserId, x.Name }).IsUnique();
        });

        b.Entity<Notification>(e =>
        {
            e.Property(x => x.Message).HasMaxLength(300);
            e.HasIndex(x => new { x.UserId, x.IsRead });
        });

        SeedData.Apply(b);
    }

    private static void OwnedBy<T>(ModelBuilder b) where T : class, IUserOwned
    {
        b.Entity<T>(e =>
        {
            e.Property(x => x.UserId).HasMaxLength(450);
            e.HasOne<IdentityUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.UserId);
        });
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now = _clock.GetUtcNow().UtcDateTime;
        foreach (var entry in ChangeTracker.Entries<ITimestamped>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Entity.CreatedAt = now;
                entry.Entity.UpdatedAt = now;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Property(x => x.CreatedAt).IsModified = false;
                entry.Entity.UpdatedAt = now;
            }
        }
        foreach (var entry in ChangeTracker.Entries<Notification>().Where(e => e.State == EntityState.Added))
        {
            entry.Entity.CreatedAt = now;
        }
        return base.SaveChangesAsync(cancellationToken);
    }
}

public class UtcDateTimeConverter() : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime, DateTime>(
    v => v.Kind == DateTimeKind.Utc ? v : v.ToUniversalTime(),
    v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
