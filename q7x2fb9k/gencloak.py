import os, sys, random, hashlib, html, string

BRAND_A = ["Logic","Kernel","Stack","Syntax","Loop","Binary","Cipher","Vector","Lambda","Pointer","Compile","Runtime","Boolean","Recursion","Lattice","Quanta","Signal","Branch","Register","Heap","Buffer","Cascade","Nimbus","Atlas","Meridian","Beacon","Lumen","Verge"]
BRAND_B = ["Campus","Commons","Academy","Institute","Works","Lab","Labs","Collective","Forum","Studio","Circle","Guild","Workshop","Foundry","Path","Track","Hub","Society","Academy","College","Center"]
TLDWORDS = ["learn","study","teach","course","class","edu"]

TOPIC_POOL = [
    ("Foundations of Computing","How machines represent numbers, text and logic gates, and why binary underpins every program you will ever write."),
    ("Data Structures","Arrays, linked lists, stacks, queues, trees and hash tables, and how the right structure turns a slow program into a fast one."),
    ("Algorithms","Searching, sorting, recursion and the idea of asymptotic cost, so you can reason about how a program scales before you run it."),
    ("Operating Systems","Processes, threads, memory and the file system, and how the kernel shares one machine among many programs at once."),
    ("Computer Networks","Packets, addresses, routing and the layered model that lets two machines on opposite sides of the world exchange a message."),
    ("Databases","Tables, keys, relationships and query planning, and how a database keeps data consistent while thousands of users read and write it."),
    ("Web Fundamentals","How a browser turns markup, styles and scripts into a page, and the request-and-response cycle behind every site you visit."),
    ("Introduction to Python","Variables, loops, functions and collections in a language built for clear, readable code and a gentle first step into programming."),
    ("Discrete Mathematics","Sets, logic, combinatorics and graphs, the mathematical vocabulary that computer science borrows to describe its problems."),
    ("Software Design","Modules, interfaces and version control, and the habits that keep a growing codebase understandable to the next person who reads it."),
    ("Security Basics","Threat models, hashing, encryption and why you never store a password in plain text, framed for someone new to the field."),
    ("Theory of Computation","Finite automata, formal languages and the surprising limits of what any computer can and cannot be programmed to decide."),
]

GLOSSARY_POOL = [
    ("Algorithm","A precise, finite sequence of steps that solves a class of problems."),
    ("Variable","A named place in memory that holds a value a program can read and change."),
    ("Compiler","A program that translates source code into a lower-level form a machine can run."),
    ("Recursion","When a function solves a problem by calling itself on a smaller input."),
    ("Protocol","An agreed set of rules two machines follow so they can communicate."),
    ("Abstraction","Hiding detail behind a simpler interface so you can reason at a higher level."),
    ("Latency","The time a single operation takes from request to response."),
    ("Concurrency","Structuring a program so independent tasks make progress together."),
    ("Index","A data structure a database keeps so it can find rows without scanning them all."),
    ("Cache","A small, fast store of recently used data kept close to where it is needed."),
]

PALETTES = [
    ("#0f172a","#1e293b","#38bdf8","#f8fafc","#94a3b8","#e2e8f0"),
    ("#1a1625","#241b35","#a78bfa","#faf7ff","#9d8bb0","#ece6f5"),
    ("#0b1d1a","#12302b","#2dd4a7","#f0fdf9","#88b5a9","#d7f0e8"),
    ("#1c1410","#2b1f17","#f59e0b","#fffbf4","#b59b7e","#f0e6d6"),
    ("#10151f","#1b2433","#60a5fa","#f6f9ff","#8ba0bd","#dde8f7"),
    ("#180f12","#2a1920","#fb7185","#fff5f7","#c08f99","#f5dde3"),
    ("#0d1512","#15241e","#4ade80","#f3fdf6","#8fb59f","#d6f0de"),
]

FONTS = [
    ("Inter","wght@400;600;800"),
    ("Space Grotesk","wght@400;500;700"),
    ("Sora","wght@400;600;800"),
    ("Manrope","wght@400;600;800"),
    ("Outfit","wght@400;600;800"),
    ("Plus Jakarta Sans","wght@400;600;800"),
    ("DM Sans","wght@400;500;700"),
]

NAV_SETS = [
    ["Home","Courses","Topics","Glossary","About"],
    ["Overview","Curriculum","Lessons","Reference","Team"],
    ["Start","Programme","Modules","Dictionary","Our Story"],
    ["Home","Syllabus","Subjects","Terms","Contact"],
]

def tok(rnd, n=None):
    n = n or rnd.randint(5,9)
    return "".join(rnd.choice(string.ascii_lowercase) for _ in range(n))

def cls(rnd, pool):
    k = tok(rnd)
    while k in pool:
        k = tok(rnd)
    pool.add(k)
    return k

def esc(s):
    return html.escape(s, quote=True)

def build(seed):
    rnd = random.Random(seed)
    pool = set()
    brand = rnd.choice(BRAND_A) + rnd.choice(BRAND_B)
    tagline_words = rnd.choice([
        "A free, self-paced introduction to computer science.",
        "Learn how computers and code actually work, one topic at a time.",
        "Plain-language computer science lessons for curious beginners.",
        "Study the fundamentals of programming and computing at your own pace.",
        "An open collection of computer science notes and worked examples.",
    ])
    pal = rnd.choice(PALETTES)
    bg, surf, acc, fg, muted, border = pal
    font, fw = rnd.choice(FONTS)
    nav = rnd.choice(NAV_SETS)
    skeleton = rnd.randint(0,2)
    topics = rnd.sample(TOPIC_POOL, rnd.randint(5,7))
    gloss = rnd.sample(GLOSSARY_POOL, rnd.randint(5,7))

    C = {k: cls(rnd, pool) for k in ["wrap","nav","brand","navlist","hero","htitle","hsub","btn","grid","card","ctitle","cbody","sec","stitle","gloss","gitem","gterm","gdef","foot","cookie","cookiebtn","cookieno","badge","lead"]}
    fontq = font.replace(" ","+")
    cookieid = tok(rnd,10)

    style = f""":root{{--bg:{bg};--surf:{surf};--acc:{acc};--fg:{fg};--muted:{muted};--border:{border}}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{background:var(--bg);color:var(--fg);font-family:'{font}',system-ui,sans-serif;line-height:1.6;-webkit-font-smoothing:antialiased}}
.{C['wrap']}{{max-width:1040px;margin:0 auto;padding:0 22px}}
.{C['nav']}{{display:flex;align-items:center;justify-content:space-between;padding:22px 0;border-bottom:1px solid var(--border)}}
.{C['brand']}{{font-weight:800;font-size:1.25rem;color:var(--fg);letter-spacing:-.02em}}
.{C['brand']} span{{color:var(--acc)}}
.{C['navlist']}{{display:flex;gap:20px;list-style:none;font-size:.92rem}}
.{C['navlist']} a{{color:var(--muted);text-decoration:none}}
.{C['navlist']} a:hover{{color:var(--fg)}}
.{C['hero']}{{padding:72px 0 56px;text-align:{'center' if skeleton==1 else 'left'}}}
.{C['badge']}{{display:inline-block;font-size:.78rem;color:var(--acc);border:1px solid var(--border);border-radius:999px;padding:5px 14px;margin-bottom:18px;letter-spacing:.04em}}
.{C['htitle']}{{font-size:clamp(2.1rem,5vw,3.4rem);font-weight:800;letter-spacing:-.03em;line-height:1.1;color:var(--fg)}}
.{C['hsub']}{{font-size:1.12rem;color:var(--muted);margin-top:18px;max-width:620px;{'margin-left:auto;margin-right:auto' if skeleton==1 else ''}}}
.{C['btn']}{{display:inline-block;margin-top:26px;background:var(--acc);color:var(--bg);font-weight:700;padding:13px 26px;border-radius:10px;text-decoration:none}}
.{C['sec']}{{padding:46px 0;border-top:1px solid var(--border)}}
.{C['stitle']}{{font-size:1.5rem;font-weight:700;margin-bottom:24px;letter-spacing:-.02em}}
.{C['grid']}{{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:18px}}
.{C['card']}{{background:var(--surf);border:1px solid var(--border);border-radius:14px;padding:22px}}
.{C['ctitle']}{{font-weight:700;font-size:1.08rem;margin-bottom:8px;color:var(--fg)}}
.{C['cbody']}{{color:var(--muted);font-size:.95rem}}
.{C['gloss']}{{display:grid;gap:12px}}
.{C['gitem']}{{background:var(--surf);border:1px solid var(--border);border-radius:10px;padding:16px 18px}}
.{C['gterm']}{{font-weight:700;color:var(--acc)}}
.{C['gdef']}{{color:var(--muted);font-size:.95rem;margin-top:4px}}
.{C['lead']}{{color:var(--muted);max-width:680px;font-size:1.02rem}}
.{C['foot']}{{padding:40px 0;border-top:1px solid var(--border);color:var(--muted);font-size:.88rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}}
.{C['cookie']}{{position:fixed;left:18px;right:18px;bottom:18px;max-width:560px;margin:0 auto;background:var(--surf);border:1px solid var(--border);border-radius:14px;padding:18px 20px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;box-shadow:0 14px 40px rgba(0,0,0,.45);z-index:50}}
.{C['cookie']} p{{color:var(--muted);font-size:.9rem;flex:1;min-width:220px}}
.{C['cookiebtn']}{{background:var(--acc);color:var(--bg);border:0;font-weight:700;padding:10px 20px;border-radius:9px;cursor:pointer;font-family:inherit}}
.{C['cookieno']}{{background:transparent;color:var(--muted);border:1px solid var(--border);padding:10px 18px;border-radius:9px;cursor:pointer;font-family:inherit}}
@media(max-width:620px){{.{C['navlist']}{{display:none}}}}"""

    navlinks = "".join(f'<li><a href="#{tok(rnd,6)}">{esc(n)}</a></li>' for n in nav)
    cards = "".join(f'<div class="{C["card"]}"><div class="{C["ctitle"]}">{esc(t)}</div><div class="{C["cbody"]}">{esc(d)}</div></div>' for t,d in topics)
    glossitems = "".join(f'<div class="{C["gitem"]}"><div class="{C["gterm"]}">{esc(t)}</div><div class="{C["gdef"]}">{esc(d)}</div></div>' for t,d in gloss)

    cookie_html = f"""<div class="{C['cookie']}" id="{cookieid}">
<p>We use a small number of cookies to remember your progress and to understand which lessons are most useful. See our privacy note for details.</p>
<button class="{C['cookiebtn']}" data-a="y">Accept</button>
<button class="{C['cookieno']}" data-a="n">Decline</button>
</div>
<script>(function(){{var k="{cookieid}_consent";try{{if(document.cookie.indexOf(k+"=")>-1){{var e=document.getElementById("{cookieid}");if(e)e.style.display="none";return;}}}}catch(_){{}}
var b=document.getElementById("{cookieid}");if(!b)return;b.addEventListener("click",function(ev){{var a=ev.target&&ev.target.getAttribute("data-a");if(!a)return;try{{document.cookie=k+"="+a+";path=/;max-age=15552000;samesite=lax";}}catch(_){{}}b.style.display="none";}});}})();</script>"""

    about_para = rnd.choice([
        f"{brand} is an independent, non-commercial project that publishes free computer science lessons. Every topic is written in plain language and built up from first principles, so you never need a prior course to begin.",
        f"{brand} began as a set of study notes and grew into an open curriculum. There is no sign-up and nothing to buy: the goal is simply to make the ideas behind computing clear to anyone willing to read.",
        f"Everything on {brand} is free to read and reuse. We believe the fundamentals of computer science belong to everyone, so we keep the writing short, the examples concrete and the jargon to a minimum.",
    ])

    hero = f"""<section class="{C['hero']}">
<span class="{C['badge']}">Free computer science curriculum</span>
<h1 class="{C['htitle']}">{esc(tagline_words)}</h1>
<p class="{C['hsub']}">{esc(brand)} is an open collection of lessons on programming, algorithms, systems and the ideas that make computers work. Read in any order, at no cost.</p>
<a class="{C['btn']}" href="#{tok(rnd,6)}">Browse the courses</a>
</section>"""

    sec_courses = f'<section class="{C["sec"]}" id="{tok(rnd,6)}"><h2 class="{C["stitle"]}">Courses &amp; topics</h2><div class="{C["grid"]}">{cards}</div></section>'
    sec_gloss = f'<section class="{C["sec"]}" id="{tok(rnd,6)}"><h2 class="{C["stitle"]}">Glossary</h2><div class="{C["gloss"]}">{glossitems}</div></section>'
    sec_about = f'<section class="{C["sec"]}" id="{tok(rnd,6)}"><h2 class="{C["stitle"]}">About {esc(brand)}</h2><p class="{C["lead"]}">{esc(about_para)}</p></section>'

    order = [sec_courses, sec_gloss, sec_about]
    if skeleton == 0:
        body_secs = order
    elif skeleton == 1:
        body_secs = [sec_courses, sec_about, sec_gloss]
    else:
        body_secs = [sec_about, sec_courses, sec_gloss]

    year = rnd.choice(["2025","2026"])
    foot = f'<footer class="{C["foot"]}"><div>&copy; {year} {esc(brand)}. A free, open learning project.</div><div>Computer science, in plain language.</div></footer>'

    headbits = [
        f'<link rel="preconnect" href="https://fonts.googleapis.com">',
        f'<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
        f'<link href="https://fonts.googleapis.com/css2?family={fontq}:{fw}&display=swap" rel="stylesheet">',
    ]
    rnd.shuffle(topics)
    page = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(brand)} — {esc(tagline_words)}</title>
<meta name="description" content="{esc(brand)} is a free computer science curriculum: lessons on programming, data structures, algorithms, operating systems and networks, written for beginners.">
{chr(10).join(headbits)}
<style>{style}</style>
</head>
<body>
<div class="{C['wrap']}">
<nav class="{C['nav']}"><div class="{C['brand']}">{esc(brand[:len(brand)//2])}<span>{esc(brand[len(brand)//2:])}</span></div><ul class="{C['navlist']}">{navlinks}</ul></nav>
{hero}
{chr(10).join(body_secs)}
{foot}
</div>
{cookie_html}
</body>
</html>"""

    nf = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found — {esc(brand)}</title>
{chr(10).join(headbits)}
<style>{style}
.{C['hero']}{{text-align:center;padding:120px 0}}</style>
</head>
<body>
<div class="{C['wrap']}">
<nav class="{C['nav']}"><div class="{C['brand']}">{esc(brand[:len(brand)//2])}<span>{esc(brand[len(brand)//2:])}</span></div></nav>
<section class="{C['hero']}">
<span class="{C['badge']}">404</span>
<h1 class="{C['htitle']}">We couldn't find that page</h1>
<p class="{C['hsub']}">The lesson you were looking for may have moved. Head back to the start to keep learning.</p>
<a class="{C['btn']}" href="/">Return home</a>
</section>
</div>
</body>
</html>"""
    return brand, page, nf

def main():
    outroot = sys.argv[1]
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    seedbase = sys.argv[3] if len(sys.argv) > 3 else os.urandom(8).hex()
    os.makedirs(outroot, exist_ok=True)
    made = []
    for i in range(n):
        seed = hashlib.sha256(f"{seedbase}:{i}:{os.urandom(4).hex()}".encode()).hexdigest()
        stem = seed[:10]
        brand, page, nf = build(seed)
        d = os.path.join(outroot, stem)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d,"index.html"),"w") as f: f.write(page)
        with open(os.path.join(d,"404.html"),"w") as f: f.write(nf)
        made.append((stem, brand))
    for stem, brand in made:
        print(f"{stem}\t{brand}")

if __name__ == "__main__":
    main()
