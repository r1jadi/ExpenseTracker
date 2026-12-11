# Production image for the API. Build context: this folder.
#   docker build -t expense-tracker-api .
#   docker run -p 8080:8080 -e ConnectionStrings__Default=... -e Jwt__Key=... expense-tracker-api

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY ExpenseTracker.API.csproj .
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app --no-restore /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_HTTP_PORTS=8080 \
    DOTNET_gcServer=0
EXPOSE 8080
# Run as the image's built-in non-root user.
USER $APP_UID
ENTRYPOINT ["dotnet", "ExpenseTracker.API.dll"]
