namespace ExpenseTracker.API.Models.Domain
{
    public class Gara
    {
        public int GaraID { get; set; }
        public string EmriGares { get; set; }
        public int LlojiGares { get; set; }


        public ICollection<Ekipi> Ekipet { get; set; }
    }
}
