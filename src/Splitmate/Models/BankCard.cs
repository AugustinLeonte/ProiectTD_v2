namespace SplitmateAPI.Models
{
    public class BankCard
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public User? User { get; set; }
        public string CardNumber { get; set; } = string.Empty;
        public string CardHolder { get; set; } = string.Empty;
        public string ExpiryDate { get; set; } = string.Empty;
        public string CardType { get; set; } = string.Empty;
        public bool IsVerified { get; set; } = false;
    }
}
