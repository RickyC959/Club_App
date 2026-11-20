import uuid
from datetime import datetime, timedelta, timezone
from django.core.management.base import BaseCommand
from apps.users.models import User
from apps.hubs.models import Hub
from apps.clubs.models import Club, Membership
from apps.events.models import Event, EventHost, EventState

class Command(BaseCommand):
    help = "Seed demo University Hub (Boston University), 10 clubs, sample officers, and 15 events (including 2 collab events)"

    def handle(self, *args, **options):
        self.stdout.write("Seeding Boston University Hub...")

        # 1. Hub
        hub, _ = Hub.objects.get_or_create(
            slug="bu",
            defaults={
                "name": "Boston University",
                "type": "university",
                "email_domain": "bu.edu",
                "latitude": 42.3505,
                "longitude": -71.1054,
                "known_locations": [
                    {"name": "George Sherman Union (GSU)", "address": "775 Commonwealth Ave", "lat": 42.3508, "lng": -71.1089},
                    {"name": "Center for Computing & Data Sciences (CDS)", "address": "665 Commonwealth Ave", "lat": 42.3499, "lng": -71.1062},
                    {"name": "Questrom School of Business", "address": "595 Commonwealth Ave", "lat": 42.3496, "lng": -71.1004},
                    {"name": "College of Arts & Sciences (CAS)", "address": "725 Commonwealth Ave", "lat": 42.3503, "lng": -71.1075},
                    {"name": "College of Communication (COM)", "address": "640 Commonwealth Ave", "lat": 42.3497, "lng": -71.1042},
                    {"name": "Agganis Arena", "address": "925 Commonwealth Ave", "lat": 42.3522, "lng": -71.1176},
                ],
            }
        )

        # 2. Users
        officer_user, _ = User.objects.get_or_create(
            email="officer@bu.edu",
            defaults={
                "name": "Sarah Chen",
                "edu_email": "officer@bu.edu",
                "active_hub": hub,
                "interest_tags": ["Tech & Coding", "Design & Creative", "Business & Entrepreneurship"],
                "avatar_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200",
            }
        )
        officer_user.active_hub = hub
        officer_user.save()

        student_user, _ = User.objects.get_or_create(
            email="student@bu.edu",
            defaults={
                "name": "Alex Rivera",
                "edu_email": "student@bu.edu",
                "active_hub": hub,
                "interest_tags": ["Tech & Coding", "Sports & Fitness", "Gaming & Esports"],
                "avatar_url": "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=200",
            }
        )
        student_user.active_hub = hub
        student_user.save()

        # 3. 10 Clubs
        club_data = [
            ("BU Open Source & Hackers", "bu-hackers", "Boston University's premier open source and competitive hackathon community.", ["Tech & Coding", "Academic & Research"], "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=200"),
            ("BU Design Club", "bu-design", "Community of UI/UX, product, and graphic designers crafting human-centered solutions.", ["Design & Creative", "Tech & Coding"], "https://images.unsplash.com/photo-1542744094-3a31f272c490?w=200"),
            ("BU Robotics Guild", "bu-robotics", "Hands-on engineering, autonomous drones, and battle robotics.", ["Tech & Coding", "Academic & Research"], "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=200"),
            ("BU Women in Computer Science", "bu-wics", "Empowering women and non-binary students in computing through mentorship.", ["Tech & Coding", "Academic & Research"], "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=200"),
            ("BU Entrepreneurship Association", "bu-ea", "Founders, builders, and early-stage startup enthusiasts connecting with VCs.", ["Business & Entrepreneurship"], "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=200"),
            ("BU Photography Society", "bu-photo", "Campus photowalks, darkroom workshops, and creative exhibitions.", ["Design & Creative", "Social & Greek Life"], "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=200"),
            ("BU Outing & Hiking Club", "bu-outing", "Weekly hikes in New England, camping trips, bouldering, and outdoor adventures.", ["Sports & Fitness", "Social & Greek Life"], "https://images.unsplash.com/photo-1551632811-561732d1e306?w=200"),
            ("BU Culinary & Baking Club", "bu-culinary", "Sharing recipes, hosting community dinners, and exploring Boston's food scene.", ["Cultural & Identity", "Social & Greek Life"], "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=200"),
            ("BU Board Game & TTRPG Guild", "bu-boardgames", "Catan, D&D, tabletop strategy, and casual game nights every Friday.", ["Gaming & Esports", "Social & Greek Life"], "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?w=200"),
            ("BU Data Science Collective", "bu-data-science", "Machine learning seminars, Kaggle study groups, and big data analysis.", ["Tech & Coding", "Academic & Research"], "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=200"),
        ]

        clubs = {}
        for name, slug, desc, tags, avatar in club_data:
            c, _ = Club.objects.get_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "hub": hub,
                    "description": desc,
                    "tags": tags,
                    "avatar_url": avatar,
                    "is_verified": True,
                    "social_links": {
                        "instagram": f"https://instagram.com/{slug}",
                        "discord": f"https://discord.gg/{slug}",
                        "website": f"https://{slug}.bu.edu",
                    }
                }
            )
            clubs[slug] = c

        # Setup memberships
        # Sarah Chen is officer/owner of bu-hackers and bu-design
        Membership.objects.get_or_create(user=officer_user, club=clubs["bu-hackers"], defaults={"role": "owner", "show_on_calendar": True})
        Membership.objects.get_or_create(user=officer_user, club=clubs["bu-design"], defaults={"role": "officer", "show_on_calendar": True})
        # Alex Rivera follows bu-hackers and bu-robotics
        Membership.objects.get_or_create(user=student_user, club=clubs["bu-hackers"], defaults={"role": "follower", "show_on_calendar": True})
        Membership.objects.get_or_create(user=student_user, club=clubs["bu-robotics"], defaults={"role": "follower", "show_on_calendar": True})
        Membership.objects.get_or_create(user=student_user, club=clubs["bu-photo"], defaults={"role": "follower", "show_on_calendar": False})

        # 4. 15 Events (including 2 Collab Events)
        now = datetime.now(timezone.utc)
        events_spec = [
            # Collab 1: Hackers × Design
            {
                "title": "Designathon Kickoff: UI/UX Meets Full-Stack",
                "desc": "Hands-on collaborative design and development sprint! Free pizza and boba provided. All skill levels welcome.",
                "start": now + timedelta(days=1, hours=2),
                "duration_hrs": 3,
                "loc": "Center for Computing & Data Sciences (CDS)",
                "addr": "665 Commonwealth Ave, Room 1101",
                "perks": ["free_food", "beginner_friendly"],
                "primary": "bu-hackers",
                "co_hosts": ["bu-design"],
                "capacity": 80,
                "flyer": "https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=800",
            },
            # Collab 2: Robotics × Data Science
            {
                "title": "AI in Robotics: Autonomous Drones & Vision AI",
                "desc": "Joint tech demo showcasing real-time obstacle avoidance and computer vision on edge hardware.",
                "start": now + timedelta(days=3, hours=4),
                "duration_hrs": 2,
                "loc": "George Sherman Union (GSU)",
                "addr": "775 Commonwealth Ave, Metcalf Ballroom",
                "perks": ["beginner_friendly"],
                "primary": "bu-robotics",
                "co_hosts": ["bu-data-science"],
                "capacity": 100,
                "flyer": "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800",
            },
            # Single Club Events
            {
                "title": "Intro to Git & GitHub Workshop",
                "desc": "Master branches, pull requests, and open source collaboration. Bring your laptop!",
                "start": now + timedelta(hours=4), # Tonight!
                "duration_hrs": 1.5,
                "loc": "CDS 5th Floor Lounge",
                "addr": "665 Commonwealth Ave",
                "perks": ["free_food", "beginner_friendly"],
                "primary": "bu-hackers",
                "co_hosts": [],
                "capacity": 40,
                "flyer": "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800",
            },
            {
                "title": "Figma Components & Design Systems Masterclass",
                "desc": "Learn how top tech companies organize scalable design systems with tokens and auto-layout.",
                "start": now + timedelta(days=2, hours=3),
                "duration_hrs": 2,
                "loc": "College of Communication (COM)",
                "addr": "640 Commonwealth Ave, Studio B",
                "perks": ["beginner_friendly"],
                "primary": "bu-design",
                "co_hosts": [],
                "capacity": 35,
                "flyer": "https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?w=800",
            },
            {
                "title": "Startup Pitch Night & VC Networking",
                "desc": "5 student founders pitch their ventures in front of Boston venture capital investors. Catered reception to follow.",
                "start": now + timedelta(days=4, hours=5),
                "duration_hrs": 2.5,
                "loc": "Questrom School of Business",
                "addr": "595 Commonwealth Ave, Auditorium",
                "perks": ["free_food", "limited_spots"],
                "primary": "bu-ea",
                "co_hosts": [],
                "capacity": 120,
                "flyer": "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=800",
            },
            {
                "title": "Women in Tech Mentorship Mixer",
                "desc": "Meet upperclassmen and alumni working at Google, Microsoft, and local Boston tech startups.",
                "start": now + timedelta(days=5, hours=1),
                "duration_hrs": 2,
                "loc": "CDS 17th Floor Event Space",
                "addr": "665 Commonwealth Ave",
                "perks": ["free_food", "beginner_friendly"],
                "primary": "bu-wics",
                "co_hosts": [],
                "capacity": 60,
                "flyer": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800",
            },
            {
                "title": "Sunset Boston Skyline Photowalk",
                "desc": "Explore the Charles River Esplanade with fellow photographers. All cameras, phones, and film shooters welcome!",
                "start": now + timedelta(days=2, hours=8),
                "duration_hrs": 2,
                "loc": "BU Beach / Marsh Plaza",
                "addr": "735 Commonwealth Ave",
                "perks": ["beginner_friendly"],
                "primary": "bu-photo",
                "co_hosts": [],
                "capacity": 30,
                "flyer": "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800",
            },
            {
                "title": "Middlesex Fells Foliage Hike & Picnic",
                "desc": "Saturday morning day-trip into Middlesex Fells. Carpools departing from Agganis Arena.",
                "start": now + timedelta(days=6, hours=3),
                "duration_hrs": 5,
                "loc": "Agganis Arena (Meetup Point)",
                "addr": "925 Commonwealth Ave",
                "perks": ["free_food", "limited_spots"],
                "primary": "bu-outing",
                "co_hosts": [],
                "capacity": 25,
                "flyer": "https://images.unsplash.com/photo-1551632811-561732d1e306?w=800",
            },
            {
                "title": "Homemade Pasta & Gnocchi Workshop",
                "desc": "Learn how to make fresh pasta from scratch! All ingredients provided. Mangia!",
                "start": now + timedelta(days=4, hours=2),
                "duration_hrs": 2.5,
                "loc": "GSU Kitchen Lab",
                "addr": "775 Commonwealth Ave, Lower Level",
                "perks": ["free_food", "limited_spots"],
                "primary": "bu-culinary",
                "co_hosts": [],
                "capacity": 20,
                "flyer": "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=800",
            },
            {
                "title": "Friday Board Game Night & Pizza",
                "desc": "Catan, Wingspan, Ticket to Ride, and party games. Drop in anytime!",
                "start": now + timedelta(days=1, hours=7),
                "duration_hrs": 4,
                "loc": "CAS Student Lounge",
                "addr": "725 Commonwealth Ave, Room 200",
                "perks": ["free_food", "beginner_friendly"],
                "primary": "bu-boardgames",
                "co_hosts": [],
                "capacity": 50,
                "flyer": "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?w=800",
            },
            {
                "title": "Kaggle Sprint: Predicting Housing Prices",
                "desc": "Beginner-friendly machine learning session using pandas and scikit-learn on Google Colab.",
                "start": now + timedelta(days=7, hours=2),
                "duration_hrs": 2,
                "loc": "CDS 3rd Floor Lab",
                "addr": "665 Commonwealth Ave",
                "perks": ["beginner_friendly"],
                "primary": "bu-data-science",
                "co_hosts": [],
                "capacity": 45,
                "flyer": "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800",
            },
            {
                "title": "Web3 & Zero-Knowledge Cryptography Reading Group",
                "desc": "Discussion on zk-SNARKs and decentralized identity primitives.",
                "start": now + timedelta(days=8, hours=4),
                "duration_hrs": 1.5,
                "loc": "CDS Room 1205",
                "addr": "665 Commonwealth Ave",
                "perks": [],
                "primary": "bu-hackers",
                "co_hosts": [],
                "capacity": 25,
                "flyer": "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=800",
            },
            {
                "title": "Portfolio Review with Senior Designers",
                "desc": "Get 1-on-1 feedback on your case studies, visual resumes, and personal websites.",
                "start": now + timedelta(days=9, hours=3),
                "duration_hrs": 2.5,
                "loc": "COM Room 205",
                "addr": "640 Commonwealth Ave",
                "perks": ["limited_spots"],
                "primary": "bu-design",
                "co_hosts": [],
                "capacity": 20,
                "flyer": "https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?w=800",
            },
            {
                "title": "Combat Robotics: Mini-Sumo Tournament",
                "desc": "Custom 1lb combat robots clash in our polycarbonate arena. Spectators welcome!",
                "start": now + timedelta(days=10, hours=5),
                "duration_hrs": 3,
                "loc": "GSU Alley",
                "addr": "775 Commonwealth Ave",
                "perks": ["free_food", "beginner_friendly"],
                "primary": "bu-robotics",
                "co_hosts": [],
                "capacity": 90,
                "flyer": "https://images.unsplash.com/photo-1563770660941-20978e870e26?w=800",
            },
            {
                "title": "Autumn Dumpling Making Extravaganza",
                "desc": "Fold and fry handmade pork, chicken, and vegetarian dumplings with Asian sauces.",
                "start": now + timedelta(days=11, hours=2),
                "duration_hrs": 3,
                "loc": "GSU Kitchen Lab",
                "addr": "775 Commonwealth Ave",
                "perks": ["free_food", "limited_spots"],
                "primary": "bu-culinary",
                "co_hosts": [],
                "capacity": 30,
                "flyer": "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=800",
            },
        ]

        created_count = 0
        for spec in events_spec:
            prim_club = clubs[spec["primary"]]
            ev, created = Event.objects.get_or_create(
                title=spec["title"],
                defaults={
                    "description": spec["desc"],
                    "start_time": spec["start"],
                    "end_time": spec["start"] + timedelta(hours=spec["duration_hrs"]),
                    "location_name": spec["loc"],
                    "location_address": spec["addr"],
                    "flyer_image_url": spec["flyer"],
                    "perks": spec["perks"],
                    "status": "published",
                    "visibility": "hub_only",
                    "max_capacity": spec["capacity"],
                    "created_by": officer_user,
                }
            )
            # Primary host
            EventHost.objects.get_or_create(
                event=ev,
                club=prim_club,
                defaults={"role": "primary", "status": "accepted", "can_edit": True, "invited_by": officer_user}
            )
            # Co-hosts
            for co_slug in spec["co_hosts"]:
                co_club = clubs[co_slug]
                EventHost.objects.get_or_create(
                    event=ev,
                    club=co_club,
                    defaults={"role": "co_host", "status": "accepted", "can_edit": True, "invited_by": officer_user}
                )

            # Add sample RSVP for student
            if created_count < 3:
                EventState.objects.get_or_create(user=student_user, event=ev, defaults={"rsvp_status": "going"})
            elif created_count < 6:
                EventState.objects.get_or_create(user=student_user, event=ev, defaults={"rsvp_status": "interested"})

            created_count += 1

        self.stdout.write(self.style.SUCCESS(f"Successfully seeded Hub '{hub.name}', 10 clubs, and {created_count} events (including 2 collabs)."))
