using System.ComponentModel.DataAnnotations;
using ExpenseTracker.API.Domain;

namespace ExpenseTracker.API.Contracts;

// Inputs use nullable value types + [Required] so a missing field is a 400 instead of silently becoming 0 / 0001-01-01.

public record CategoryInput(
    [Required, StringLength(60, MinimumLength = 1)] string Name,
    [StringLength(250)] string? Description,
    [Required, RegularExpression("^#[0-9a-fA-F]{6}$", ErrorMessage = "Color must be a hex value like #f97316.")] string Color);

public record CategoryDto(int Id, string Name, string? Description, string Color);

public record CurrencyInput(
    [Required, RegularExpression("^[A-Za-z]{3}$", ErrorMessage = "Use a 3-letter ISO code like EUR.")] string Code,
    [Required, StringLength(60, MinimumLength = 1)] string Name,
    [Required, StringLength(8, MinimumLength = 1)] string Symbol);

public record CurrencyDto(int Id, string Code, string Name, string Symbol);

public record TagRef(int Id, string Name);

public record ExpenseInput(
    [Required, Range(0.01, 1_000_000_000)] decimal? Amount,
    [Required] DateOnly? Date,
    [StringLength(250)] string? Description,
    [Required] int? CategoryId,
    [Required] int? CurrencyId,
    int? PaymentMethodId,
    IReadOnlyList<int>? TagIds);

public record ExpenseDto(
    int Id, decimal Amount, DateOnly Date, string? Description,
    int CategoryId, string CategoryName, string CategoryColor,
    int CurrencyId, string CurrencyCode, string CurrencySymbol,
    int? PaymentMethodId, string? PaymentMethodName,
    int? RecurringExpenseId,
    List<TagRef> Tags,
    DateTime CreatedAt);

public record IncomeInput(
    [Required, Range(0.01, 1_000_000_000)] decimal? Amount,
    [Required] DateOnly? Date,
    [Required, StringLength(100, MinimumLength = 1)] string Source,
    [StringLength(250)] string? Description,
    [Required] int? CurrencyId);

public record IncomeDto(int Id, decimal Amount, DateOnly Date, string Source, string? Description,
    int CurrencyId, string CurrencyCode, string CurrencySymbol, DateTime CreatedAt);

public record BudgetInput(
    [Required] int? CategoryId,
    [Required] int? CurrencyId,
    [Required, Range(0.01, 1_000_000_000)] decimal? Limit,
    [Required] BudgetPeriod? Period);

public record BudgetDto(int Id, int CategoryId, string CategoryName, string CategoryColor,
    int CurrencyId, string CurrencyCode, string CurrencySymbol,
    decimal Limit, BudgetPeriod Period, decimal Spent);

public record GoalInput(
    [Required, StringLength(100, MinimumLength = 1)] string Name,
    [Required] int? CurrencyId,
    [Required, Range(0.01, 1_000_000_000)] decimal? TargetAmount,
    [Range(0, 1_000_000_000)] decimal SavedAmount,
    DateOnly? DueDate);

public record GoalDto(int Id, string Name, int CurrencyId, string CurrencyCode, string CurrencySymbol,
    decimal TargetAmount, decimal SavedAmount, DateOnly? DueDate);

public record ContributionInput([Required, Range(-1_000_000_000, 1_000_000_000)] decimal? Amount);

public record SubscriptionInput(
    [Required, StringLength(100, MinimumLength = 1)] string ServiceName,
    [Required] int? CurrencyId,
    [Required, Range(0.01, 1_000_000_000)] decimal? Cost,
    [Required] RecurrenceInterval? BillingCycle,
    [Required] DateOnly? NextRenewalDate,
    bool IsActive = true);

public record SubscriptionDto(int Id, string ServiceName, int CurrencyId, string CurrencyCode, string CurrencySymbol,
    decimal Cost, RecurrenceInterval BillingCycle, DateOnly NextRenewalDate, bool IsActive);

public record RecurringExpenseInput(
    [Required, StringLength(250, MinimumLength = 1)] string Description,
    [Required] int? CategoryId,
    [Required] int? CurrencyId,
    [Required, Range(0.01, 1_000_000_000)] decimal? Amount,
    [Required] RecurrenceInterval? Interval,
    [Required] DateOnly? NextDueDate,
    bool IsActive = true);

public record RecurringExpenseDto(int Id, string Description, int CategoryId, string CategoryName,
    int CurrencyId, string CurrencyCode, string CurrencySymbol,
    decimal Amount, RecurrenceInterval Interval, DateOnly NextDueDate, bool IsActive);

public record PaymentMethodInput(
    [Required, StringLength(60, MinimumLength = 1)] string Name,
    [Required] PaymentMethodType? Type,
    [StringLength(120)] string? Details);

public record PaymentMethodDto(int Id, string Name, PaymentMethodType Type, string? Details);

public record TagInput([Required, StringLength(40, MinimumLength = 1)] string Name);

public record TagDto(int Id, string Name, int ExpenseCount);

public record NotificationDto(int Id, string Message, NotificationType Type, bool IsRead, DateTime CreatedAt);

public record SettingsDto(int? DefaultCurrencyId);

public record SettingsInput(int? DefaultCurrencyId);
