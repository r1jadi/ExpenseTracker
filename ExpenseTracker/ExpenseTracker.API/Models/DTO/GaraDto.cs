using ExpenseTracker.API.Models.Domain;

namespace ExpenseTracker.API.Models.DTO
{
    public class GaraDto
    {
        public int GaraID { get; set; }
        public string EmriGares { get; set; }
        public int LlojiGares { get; set; }


        public ICollection<Ekipi> Ekipet { get; set; }
    }
}
