using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SplitmateAPI.Data;
using SplitmateAPI.Models;

namespace SplitmateAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class UserController : ControllerBase
    {
        private readonly SplitmateDbContext _context;
        private readonly PasswordHasher<User> _passwordHasher = new();

        public UserController(SplitmateDbContext context)
        {
            _context = context;
        }

        // DTO to avoid exposing passwords in API responses
        private object SafeUser(User u) => new { u.Id, u.Username, u.Email, u.UniqueId, u.Theme, u.PreferredCurrency };

        [HttpGet]
        public async Task<ActionResult<IEnumerable<object>>> GetUsers()
        {
            var users = await _context.Users
                .Select(u => new { u.Id, u.Username, u.Email, u.UniqueId, u.Theme, u.PreferredCurrency })
                .ToListAsync();
            return Ok(users);
        }

        [HttpPost]
        public async Task<ActionResult<object>> CreateUser(User newUser)
        {
            if (string.IsNullOrWhiteSpace(newUser.Username) ||
                string.IsNullOrWhiteSpace(newUser.Email) ||
                string.IsNullOrWhiteSpace(newUser.Password))
            {
                return BadRequest("Username, email și parola sunt obligatorii.");
            }

            if (newUser.Password.Length < 6)
            {
                return BadRequest("Parola trebuie să aibă minim 6 caractere.");
            }

            newUser.Username = newUser.Username.Trim();
            newUser.Email = newUser.Email.Trim();

            if (await _context.Users.AnyAsync(u => u.Email.ToLower() == newUser.Email.ToLower()))
            {
                return BadRequest("Există deja un cont cu acest email.");
            }

            if (await _context.Users.AnyAsync(u => u.Username.ToLower() == newUser.Username.ToLower()))
            {
                return BadRequest("Există deja un cont cu acest username.");
            }

            // Generate unique SM ID
            string uniqueId;
            do
            {
                uniqueId = "SM-" + Guid.NewGuid().ToString("N").Substring(0, 6).ToUpper();
            } while (await _context.Users.AnyAsync(u => u.UniqueId == uniqueId));
            newUser.UniqueId = uniqueId;

            newUser.Password = _passwordHasher.HashPassword(newUser, newUser.Password);
            _context.Users.Add(newUser);
            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                return BadRequest("Email-ul sau username-ul este deja folosit.");
            }
            return Ok(SafeUser(newUser));
        }

        [HttpPost("login")]
        public async Task<ActionResult<object>> Login(LoginRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            {
                return BadRequest("Email-ul și parola sunt obligatorii.");
            }

            var user = await _context.Users.FirstOrDefaultAsync(
                u => u.Email.ToLower() == request.Email.ToLower());

            if (user == null)
            {
                return BadRequest("Nu există niciun cont cu acest email.");
            }

            var passwordVerification = _passwordHasher.VerifyHashedPassword(user, user.Password, request.Password);
            if (passwordVerification == PasswordVerificationResult.Failed)
            {
                // Backward compatibility for users created before password hashing.
                if (user.Password != request.Password)
                {
                    return BadRequest("Parola este incorectă.");
                }

                user.Password = _passwordHasher.HashPassword(user, request.Password);
                await _context.SaveChangesAsync();
            }
            else if (passwordVerification == PasswordVerificationResult.SuccessRehashNeeded)
            {
                user.Password = _passwordHasher.HashPassword(user, request.Password);
                await _context.SaveChangesAsync();
            }

            return Ok(SafeUser(user));
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<object>> GetUserById(int id)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null)
            {
                return NotFound(new { message = $"Utilizatorul cu ID-ul {id} nu a fost găsit." });
            }

            return Ok(SafeUser(user));
        }

        [HttpPut("{id}/profile")]
        public async Task<ActionResult<object>> UpdateProfile(int id, UpdateUserProfileRequest request)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null)
            {
                return NotFound(new { message = $"Utilizatorul cu ID-ul {id} nu a fost găsit." });
            }

            if (string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Email))
            {
                return BadRequest("Username și email sunt obligatorii.");
            }

            if (await _context.Users.AnyAsync(u =>
                u.Id != id &&
                u.Email.ToLower() == request.Email.ToLower()))
            {
                return BadRequest("Email-ul este deja folosit de alt utilizator.");
            }

            if (await _context.Users.AnyAsync(u =>
                u.Id != id &&
                u.Username.ToLower() == request.Username.Trim().ToLower()))
            {
                return BadRequest("Username-ul este deja folosit de alt utilizator.");
            }

            user.Username = request.Username.Trim();
            user.Email = request.Email.Trim();

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                return BadRequest("Email-ul sau username-ul este deja folosit.");
            }
            return Ok(SafeUser(user));
        }

        [HttpPut("{id}/password")]
        public async Task<IActionResult> ChangePassword(int id, ChangePasswordRequest request)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null)
            {
                return NotFound(new { message = $"Utilizatorul cu ID-ul {id} nu a fost găsit." });
            }

            if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
            {
                return BadRequest("Parola curentă și parola nouă sunt obligatorii.");
            }

            var currentPasswordCheck = _passwordHasher.VerifyHashedPassword(user, user.Password, request.CurrentPassword);
            if (currentPasswordCheck == PasswordVerificationResult.Failed && user.Password != request.CurrentPassword)
            {
                return BadRequest("Parola curentă este incorectă.");
            }

            if (request.NewPassword.Length < 6)
            {
                return BadRequest("Parola nouă trebuie să aibă minim 6 caractere.");
            }

            user.Password = _passwordHasher.HashPassword(user, request.NewPassword);
            await _context.SaveChangesAsync();
            return Ok(new { message = "Parola a fost actualizată cu succes." });
        }

        [HttpPut("{id}/theme")]
        public async Task<ActionResult> UpdateTheme(int id, [FromBody] string theme)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null) return NotFound("Utilizatorul nu există.");
            user.Theme = theme;
            await _context.SaveChangesAsync();
            return Ok(SafeUser(user));
        }

        [HttpPut("{id}/preferences")]
        public async Task<ActionResult> UpdatePreferences(int id, [FromBody] UserPreferencesRequest request)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null) return NotFound("Utilizatorul nu există.");
            user.PreferredCurrency = request.PreferredCurrency;
            await _context.SaveChangesAsync();
            return Ok(SafeUser(user));
        }

        [HttpGet("by-unique-id/{uniqueId}")]
        public async Task<ActionResult<object>> GetUserByUniqueId(string uniqueId)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.UniqueId.ToLower() == uniqueId.Trim().ToLower());
            if (user == null) return NotFound("Utilizatorul nu a fost găsit.");
            return Ok(SafeUser(user));
        }

        [HttpPost("seed-demo")]
        public async Task<ActionResult> SeedDemo()
        {
            // Seed a demo account
            var email = "test.user@splitmate.ro";
            var existing = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email.ToLower());
            if (existing != null)
            {
                return Ok(new { message = "Baza de date demo este deja populata cu acest cont.", user = SafeUser(existing) });
            }

            var demoUser = new User
            {
                Username = "Luca_Splitmate",
                Email = email,
                Password = _passwordHasher.HashPassword(null!, "Luca2026!"),
                UniqueId = "SM-LUCA2026",
                Theme = "light",
                PreferredCurrency = "RON"
            };
            _context.Users.Add(demoUser);
            await _context.SaveChangesAsync();

            // Create friends
            var f1 = new User { Username = "Andrei_Boss", Email = "andrei@yahoo.com", Password = "123", UniqueId = "SM-ANDREI" };
            var f2 = new User { Username = "Elena_Ionescu", Email = "elena.i@gmail.com", Password = "123", UniqueId = "SM-ELENA" };
            var f3 = new User { Username = "Cristi_99", Email = "cristi99@outlook.com", Password = "123", UniqueId = "SM-CRISTI" };
            _context.Users.AddRange(f1, f2, f3);
            await _context.SaveChangesAsync();

            // Establish friendships
            _context.Friends.AddRange(
                new Friends { UserId = demoUser.Id, FriendId = f1.Id },
                new Friends { UserId = f1.Id, FriendId = demoUser.Id },
                new Friends { UserId = demoUser.Id, FriendId = f2.Id },
                new Friends { UserId = f2.Id, FriendId = demoUser.Id },
                new Friends { UserId = demoUser.Id, FriendId = f3.Id },
                new Friends { UserId = f3.Id, FriendId = demoUser.Id }
            );

            // Create groups
            var g1 = new Group { GroupName = "Apartament 24" };
            var g2 = new Group { GroupName = "Trip Weekend" };
            _context.Groups.AddRange(g1, g2);
            await _context.SaveChangesAsync();

            // Add members
            _context.GroupMembers.AddRange(
                new GroupMember { GroupId = g1.Id, UserId = demoUser.Id },
                new GroupMember { GroupId = g1.Id, UserId = f1.Id },
                new GroupMember { GroupId = g1.Id, UserId = f2.Id },
                new GroupMember { GroupId = g2.Id, UserId = demoUser.Id },
                new GroupMember { GroupId = g2.Id, UserId = f2.Id },
                new GroupMember { GroupId = g2.Id, UserId = f3.Id }
            );

            // 3 months of history: March, April, May 2026
            var now = new DateTime(2026, 6, 1, 9, 0, 0, DateTimeKind.Utc);
            var e1 = new Expense { Description = "Bilete concert", Amount = 350.00m, Category = "DIVERTISMENT", Date = now.AddDays(-75), PayerId = demoUser.Id, GroupId = g2.Id };
            var e2 = new Expense { Description = "Abonament sala", Amount = 150.00m, Category = "SPORT", Date = now.AddDays(-65), PayerId = demoUser.Id, GroupId = g1.Id };
            var e3 = new Expense { Description = "Factura gaze", Amount = 480.00m, Category = "TRANSPORT", Date = now.AddDays(-55), PayerId = f1.Id, GroupId = g1.Id };
            var e4 = new Expense { Description = "Medicamente gripa", Amount = 85.00m, Category = "SANATATE", Date = now.AddDays(-45), PayerId = demoUser.Id, GroupId = g1.Id };
            var e5 = new Expense { Description = "Cumparaturi saptamanale Lidl", Amount = 290.00m, Category = "SHOPPING", Date = now.AddDays(-35), PayerId = demoUser.Id, GroupId = g1.Id };
            var e6 = new Expense { Description = "Cina Restaurant Hanul berarilor", Amount = 240.00m, Category = "RESTAURANT", Date = now.AddDays(-25), PayerId = demoUser.Id, GroupId = g2.Id };
            var e7 = new Expense { Description = "Combustibil munte", Amount = 180.00m, Category = "TRANSPORT", Date = now.AddDays(-15), PayerId = demoUser.Id, GroupId = g2.Id };
            var e8 = new Expense { Description = "Meci tenis de masa", Amount = 60.00m, Category = "SPORT", Date = now.AddDays(-5), PayerId = demoUser.Id, GroupId = g2.Id };

            _context.Expenses.AddRange(e1, e2, e3, e4, e5, e6, e7, e8);
            await _context.SaveChangesAsync();

            // Rebuild debts for each expense manually to avoid missing logic
            var allExpenses = new[] { e1, e2, e3, e4, e5, e6, e7, e8 };
            foreach (var exp in allExpenses)
            {
                var members = await _context.GroupMembers.Where(gm => gm.GroupId == exp.GroupId).Select(gm => gm.UserId).ToListAsync();
                var otherMembers = members.Where(id => id != exp.PayerId).ToList();
                var baseShare = exp.Amount / members.Count;
                foreach (var memberId in otherMembers)
                {
                    _context.Debts.Add(new Debt
                    {
                        Amount = Math.Round(baseShare, 2),
                        FromUserId = memberId,
                        ToUserId = exp.PayerId,
                        ExpenseId = exp.Id
                    });
                }
            }

            // Seed Bank Cards
            _context.BankCards.AddRange(
                new BankCard { UserId = demoUser.Id, CardNumber = "4111 2222 3333 4444", CardHolder = "LUCA SPLITMATE", ExpiryDate = "12/28", CardType = "Visa", IsVerified = true },
                new BankCard { UserId = demoUser.Id, CardNumber = "5100 9999 8888 7777", CardHolder = "LUCA SPLITMATE", ExpiryDate = "08/29", CardType = "MasterCard", IsVerified = false }
            );

            // Seed Activity Logs
            _context.ActivityLogs.AddRange(
                new ActivityLog { UserId = demoUser.Id, ActionDescription = "A creat contul Splitmate.", Timestamp = now.AddDays(-90) },
                new ActivityLog { UserId = demoUser.Id, ActionDescription = "L-a adăugat pe Andrei_Boss ca prieten.", Timestamp = now.AddDays(-88) },
                new ActivityLog { UserId = demoUser.Id, ActionDescription = "A creat grupul Apartament 24.", Timestamp = now.AddDays(-85) },
                new ActivityLog { UserId = demoUser.Id, ActionDescription = "A adăugat cardul principal Visa.", Timestamp = now.AddDays(-80) },
                new ActivityLog { UserId = demoUser.Id, ActionDescription = "A adăugat cheltuiala 'Bilete concert' în valoare de 350.00 RON.", Timestamp = now.AddDays(-75) },
                new ActivityLog { UserId = demoUser.Id, ActionDescription = "A adăugat cheltuiala 'Cumparaturi saptamanale Lidl' în valoare de 290.00 RON.", Timestamp = now.AddDays(-35) }
            );

            await _context.SaveChangesAsync();
            return Ok(new { message = "Datele demo pe 3 luni au fost create cu succes!", user = SafeUser(demoUser) });
        }

        public class UserPreferencesRequest
        {
            public string PreferredCurrency { get; set; } = "RON";
        }

        public class UpdateUserProfileRequest
        {
            public string Username { get; set; } = string.Empty;
            public string Email { get; set; } = string.Empty;
        }

        public class ChangePasswordRequest
        {
            public string CurrentPassword { get; set; } = string.Empty;
            public string NewPassword { get; set; } = string.Empty;
        }

        public class LoginRequest
        {
            public string Email { get; set; } = string.Empty;
            public string Password { get; set; } = string.Empty;
        }
    }
}
