namespace ExpenseTracker.API.Domain;

/// <summary>Rows that belong to a single user. The API only ever returns a user's own rows.</summary>
public interface IUserOwned
{
    string UserId { get; set; }
}

/// <summary>Rows whose CreatedAt/UpdatedAt are filled in automatically by the DbContext.</summary>
public interface ITimestamped
{
    DateTime CreatedAt { get; set; }
    DateTime UpdatedAt { get; set; }
}

public interface IEntity
{
    int Id { get; set; }
}

// ---------- Shared reference data (managed by admins) ----------

public class Category : IEntity
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    /// <summary>Hex colour used in charts, e.g. "#f97316".</summary>
    public string Color { get; set; } = "#64748b";
}

public class Currency : IEntity
{
    public int Id { get; set; }
    /// <summary>ISO 4217 code, e.g. "EUR".</summary>
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Symbol { get; set; } = "";
}

// ---------- Per-user data ----------

public class Expense : IEntity, IUserOwned, ITimestamped
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;
    public int CurrencyId { get; set; }
    public Currency Currency { get; set; } = null!;
    public int? PaymentMethodId { get; set; }
    public PaymentMethod? PaymentMethod { get; set; }
    /// <summary>Set when the expense was created automatically from a recurring expense.</summary>
    public int? RecurringExpenseId { get; set; }
    public RecurringExpense? RecurringExpense { get; set; }
    public decimal Amount { get; set; }
    public DateOnly Date { get; set; }
    public string? Description { get; set; }
    public List<Tag> Tags { get; set; } = [];
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class Income : IEntity, IUserOwned, ITimestamped
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public int CurrencyId { get; set; }
    public Currency Currency { get; set; } = null!;
    public decimal Amount { get; set; }
    public string Source { get; set; } = "";
    public DateOnly Date { get; set; }
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class Budget : IEntity, IUserOwned, ITimestamped
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;
    public int CurrencyId { get; set; }
    public Currency Currency { get; set; } = null!;
    public decimal Limit { get; set; }
    public BudgetPeriod Period { get; set; } = BudgetPeriod.Monthly;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class Goal : IEntity, IUserOwned, ITimestamped
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public string Name { get; set; } = "";
    public int CurrencyId { get; set; }
    public Currency Currency { get; set; } = null!;
    public decimal TargetAmount { get; set; }
    public decimal SavedAmount { get; set; }
    public DateOnly? DueDate { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class Subscription : IEntity, IUserOwned, ITimestamped
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public string ServiceName { get; set; } = "";
    public int CurrencyId { get; set; }
    public Currency Currency { get; set; } = null!;
    public decimal Cost { get; set; }
    public RecurrenceInterval BillingCycle { get; set; } = RecurrenceInterval.Monthly;
    public DateOnly NextRenewalDate { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>A template that the background job turns into real expenses when it is due.</summary>
public class RecurringExpense : IEntity, IUserOwned, ITimestamped
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public string Description { get; set; } = "";
    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;
    public int CurrencyId { get; set; }
    public Currency Currency { get; set; } = null!;
    public decimal Amount { get; set; }
    public RecurrenceInterval Interval { get; set; } = RecurrenceInterval.Monthly;
    public DateOnly NextDueDate { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class PaymentMethod : IEntity, IUserOwned
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public string Name { get; set; } = "";
    public PaymentMethodType Type { get; set; } = PaymentMethodType.Card;
    public string? Details { get; set; }
}

public class Tag : IEntity, IUserOwned
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public string Name { get; set; } = "";
    public List<Expense> Expenses { get; set; } = [];
}

public class Notification : IEntity, IUserOwned
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public string Message { get; set; } = "";
    public NotificationType Type { get; set; } = NotificationType.Info;
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class UserSettings : IUserOwned
{
    public string UserId { get; set; } = "";
    public int? DefaultCurrencyId { get; set; }
    public Currency? DefaultCurrency { get; set; }
}

public enum BudgetPeriod { Weekly, Monthly, Yearly }

public enum RecurrenceInterval { Daily, Weekly, Monthly, Yearly }

public enum PaymentMethodType { Cash, Card, BankTransfer, Other }

public enum NotificationType { Info, Reminder, BudgetWarning, BudgetExceeded }

public static class DateMath
{
    public static DateOnly Advance(DateOnly date, RecurrenceInterval interval) => interval switch
    {
        RecurrenceInterval.Daily => date.AddDays(1),
        RecurrenceInterval.Weekly => date.AddDays(7),
        RecurrenceInterval.Monthly => date.AddMonths(1),
        RecurrenceInterval.Yearly => date.AddYears(1),
        _ => throw new ArgumentOutOfRangeException(nameof(interval)),
    };

    /// <summary>First and last day of the budget period that contains <paramref name="today"/>. Weeks start on Monday.</summary>
    public static (DateOnly Start, DateOnly End) PeriodContaining(DateOnly today, BudgetPeriod period)
    {
        switch (period)
        {
            case BudgetPeriod.Weekly:
                var offset = ((int)today.DayOfWeek + 6) % 7;
                var monday = today.AddDays(-offset);
                return (monday, monday.AddDays(6));
            case BudgetPeriod.Yearly:
                return (new DateOnly(today.Year, 1, 1), new DateOnly(today.Year, 12, 31));
            default:
                var first = new DateOnly(today.Year, today.Month, 1);
                return (first, first.AddMonths(1).AddDays(-1));
        }
    }
}
