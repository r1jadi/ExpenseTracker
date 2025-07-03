using ExpenseTracker.API.Models.Domain;

namespace ExpenseTracker.API.Models.DTO
{
    public class EkipiDto
    {
        public int EkipiID { get; set; }
        public string EmriEkipit { get; set; }
        public int NumriPjesetareve { get; set; }
        public int ID_Gara { get; set; }


        public Gara Gara { get; set; }
    }
}
