using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ExpenseTracker.API.Migrations
{
    /// <inheritdoc />
    public partial class Mbrotja1 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "TeamID1",
                table: "Players",
                type: "int",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Garat",
                columns: table => new
                {
                    GaraID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EmriGares = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    LlojiGares = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Garat", x => x.GaraID);
                });

            migrationBuilder.CreateTable(
                name: "Ekipet",
                columns: table => new
                {
                    EkipiID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EmriEkipit = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    NumriPjesetareve = table.Column<int>(type: "int", nullable: false),
                    ID_Gara = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Ekipet", x => x.EkipiID);
                    table.ForeignKey(
                        name: "FK_Ekipet_Garat_ID_Gara",
                        column: x => x.ID_Gara,
                        principalTable: "Garat",
                        principalColumn: "GaraID",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.UpdateData(
                table: "Players",
                keyColumn: "PlayerID",
                keyValue: 1,
                column: "TeamID1",
                value: null);

            migrationBuilder.UpdateData(
                table: "Players",
                keyColumn: "PlayerID",
                keyValue: 2,
                column: "TeamID1",
                value: null);

            migrationBuilder.UpdateData(
                table: "Players",
                keyColumn: "PlayerID",
                keyValue: 3,
                column: "TeamID1",
                value: null);

            migrationBuilder.UpdateData(
                table: "Players",
                keyColumn: "PlayerID",
                keyValue: 4,
                column: "TeamID1",
                value: null);

            migrationBuilder.UpdateData(
                table: "Players",
                keyColumn: "PlayerID",
                keyValue: 5,
                column: "TeamID1",
                value: null);

            migrationBuilder.UpdateData(
                table: "Players",
                keyColumn: "PlayerID",
                keyValue: 6,
                column: "TeamID1",
                value: null);

            migrationBuilder.CreateIndex(
                name: "IX_Players_TeamID1",
                table: "Players",
                column: "TeamID1");

            migrationBuilder.CreateIndex(
                name: "IX_Ekipet_ID_Gara",
                table: "Ekipet",
                column: "ID_Gara");

            migrationBuilder.AddForeignKey(
                name: "FK_Players_Teams_TeamID1",
                table: "Players",
                column: "TeamID1",
                principalTable: "Teams",
                principalColumn: "TeamID");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Players_Teams_TeamID1",
                table: "Players");

            migrationBuilder.DropTable(
                name: "Ekipet");

            migrationBuilder.DropTable(
                name: "Garat");

            migrationBuilder.DropIndex(
                name: "IX_Players_TeamID1",
                table: "Players");

            migrationBuilder.DropColumn(
                name: "TeamID1",
                table: "Players");
        }
    }
}
