"""Checks for src/fetch_items.py's page reader, offline, on trimmed copies of Bulbapedia pages in tests/fixtures/items/.
Run: python3 tests/fetch_items_test.py"""
import os, sys, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'src'))
sys.dont_write_bytecode = True
from fetch_items import clean, games_of, split_places, only_games, parse_page, item_list  # noqa: E402

FIX = os.path.join(ROOT, 'tests', 'fixtures', 'items')
FIXTURES = sorted(f[:-3] for f in os.listdir(FIX) if f.endswith('.wt'))
def fixture(name):
    with open(os.path.join(FIX, name + '.wt'), encoding='utf-8') as f: return f.read()


class Reader(unittest.TestCase):
    def test_clean_templates(self):
        self.assertEqual(clean("{{rt|115|Hoenn}}"), "Route 115")
        self.assertEqual(clean("[[Route]]s {{rtn|12|Kanto}} and {{rtn|16|Kanto}}"), "Routes 12 and 16")
        self.assertEqual(clean("{{safari|Kanto}}"), "Safari Zone")
        self.assertEqual(clean("{{badge|Heat}}"), "Heat Badge")
        self.assertEqual(clean("{{prof|Oak}}"), "Professor Oak")
        self.assertEqual(clean("{{player}}'s {{jo|Mom}}"), "the player's Mom")
        self.assertEqual(clean("{{DL|Grand Underground|Merchants|Grand Underground merchant}}"), "Grand Underground merchant")
        self.assertEqual(clean("Held by {{wild|Snorlax|g=2}}"), "Held by wild Snorlax")
        self.assertEqual(clean("[[Celadon City]] Restaurant"), "Celadon City Restaurant")
        self.assertEqual(clean("{{tt|*|No longer in service}}"), "")
        self.assertEqual(clean("{{ci|Vermilion}}"), "Vermilion City")
        self.assertEqual(clean("{{kal|Victory Road}}"), "Victory Road")
        self.assertEqual(clean("{{FB|Kanto|Power Plant}}"), "Power Plant")
        self.assertEqual(clean("in {{game|FireRed and LeafGreen|s}}"), "in FireRed and LeafGreen")
        self.assertEqual(clean("{{Watt|3,000}}"), "3,000 W")
        self.assertIsNone(clean("{{unknowntemplate|x}} Cave"))
        self.assertIsNone(clean("Trainer Hill (Japan-only e-Reader)"))
        self.assertIsNone(clean("Transfer from {{pkmn|Dream Radar}}"))

    def test_games_of(self):
        self.assertEqual(games_of("{{gameabbrev1|RBY}}/{{gameabbrev1|RGBY}}"), ["red", "blue", "yellow"])
        self.assertEqual(games_of("{{gameabbrev3|RSE}}"), ["ruby", "sapphire", "emerald"])
        self.assertEqual(games_of("{{gameabbrev7|SMUSUMPE}}"), ["sun", "moon", "ultra-sun", "ultra-moon", "lets-go-pikachu", "lets-go-eevee"])
        self.assertEqual(games_of("{{gameabbrev8|SwShBDSPLA}}"), ["sword", "shield"])
        self.assertEqual(games_of("{{gameabbrevss|Colo}}"), [])

    def test_split_and_only_games(self):
        parts = split_places("[[Black City]]{{sup/5|Bl}}/[[White Forest]]{{sup/5|W}} (Rosa)")
        self.assertEqual(len(parts), 2)
        self.assertEqual(only_games(parts[0], 5), {"black"})
        self.assertEqual(only_games(parts[1], 5), {"white"})
        self.assertEqual(only_games("{{a|Pickup}}{{sup/3|E}}", 3), {"emerald"})
        self.assertEqual(split_places("Route 4 (north, west), Mt. Moon"), ["Route 4 (north, west)", "Mt. Moon"])
        self.assertEqual(split_places("[[Goldenrod Game Corner]]<sup>JP only</sup>, [[Celadon Department Store]]"),
                         ["[[Goldenrod Game Corner]]<sup>JP only</sup>", "[[Celadon Department Store]]"])

    def test_parse_tm_and_hm_pages(self):
        tm78 = parse_page(fixture("TM78"))
        self.assertEqual(tm78["white"], [["Clay", "prize", "", 0, 0]])
        self.assertEqual(tm78["x"][0][:4], ["Lumiose City Poké Mart", "buy", "South Boulevard", 10000])
        self.assertNotIn("red", tm78)
        hm03 = parse_page(fixture("HM03"))
        self.assertEqual(hm03["firered"][0][0], "Safari Zone")

    def test_parse_item_pages(self):
        self.assertEqual([p[0] for p in parse_page(fixture("Leftovers"))["firered"]], ["Routes 12 and 16"])
        bike = parse_page(fixture("Bicycle"))["white"][0]
        self.assertEqual(bike[:2], ["Nimbasa City", "gift"])
        self.assertIn("Day-Care Man", bike[2])
        moon = parse_page(fixture("Moon_Stone"))
        self.assertIn("Mt. Moon", [p[0] for p in moon["firered"]])
        held = [p for p in moon["firered"] if p[1] == "held"]
        self.assertTrue(held and held[0][0] == "wild Clefairy" and held[0][4] == 1)
        self.assertTrue(all(p[0] != "Pickup" or p[1] == "other" for g in moon.values() for p in g))
        self.assertEqual(parse_page(fixture("Choice_Scarf"))["x"], [["Battle Maison", "buy", "48 BP", 0, 1]])

    def test_one_game_notes_inside_lists(self):
        page = lambda rows: "==In the core series games==\n{{ItemAvailability/head|items}}\n" + "".join("|-\n| %s\n| %s\n| \n" % r for r in rows) + "|}\n"
        held = parse_page(page([("{{gameabbrev7|SMUSUM}}", "Held by {{wild|Grimer}} and {{wild|Garbodor}}{{sup/7|SM}} (5% chance each)")]))
        self.assertEqual(held["ultra-sun"], [["wild Grimer", "held", "5% chance each", 0, 0]])
        self.assertEqual(held["sun"], [["wild Grimer and wild Garbodor", "held", "5% chance each", 0, 0]])
        belt = parse_page(page([("{{gameabbrev5|BW}}", "Held by {{wild|Sawk}}{{sup/5|B}} and {{wild|Throh}}{{sup/5|W}} (1% chance each)")]))
        self.assertEqual([belt["black"][0][0], belt["white"][0][0]], ["wild Sawk", "wild Throh"])
        routes = parse_page(page([("{{gameabbrev4|DPPt}}", "[[Route]]s {{rtn|212|Sinnoh}}{{sup/4|Pt}} and {{rtn|225|Sinnoh}}")]))
        self.assertEqual([routes["diamond"][0][0], routes["platinum"][0][0]], ["Route 225", "Routes 212 and 225"])
        elec = parse_page(page([("{{gameabbrev4|DPPt}}", "Held by {{wild|Elekid}} (50%{{sup/4|D}}/5%{{sup/4|P}} chance) and {{wild|Electabuzz}}{{sup/4|Pt}} (5% chance)")]))
        self.assertTrue(elec["platinum"][0][0].startswith("wild Elekid"), elec["platinum"])
        tm = lambda rows: "==In the core series games==\n" + "".join("{{TMtable/row|%s|%s|N/A|N/A}}\n" % r for r in rows)
        tm83 = parse_page(tm([("{{gameabbrev5|BW}}", "Prize for defeating [[Cilan]], [[Chili]], or [[Cress]]")]))
        self.assertEqual(tm83["white"], [["Cilan, Chili or Cress", "prize", "", 0, 0]])
        tm03 = parse_page(tm([("{{gameabbrev3|RSE}}", "Prize for defeating [[Wallace]]{{sup/3|RS}}/[[Juan]]{{sup/3|E}}")]))
        self.assertEqual([tm03["ruby"], tm03["emerald"]], [[["Wallace", "prize", "", 0, 0]], [["Juan", "prize", "", 0, 0]]])
        tm82 = parse_page(tm([("{{gameabbrev5|BW}}", "Prize for defeating [[Drayden]]{{sup/5|Bl}} or [[Iris]]{{sup/5|W}}")]))
        self.assertEqual([tm82["black"][0][0], tm82["white"][0][0]], ["Drayden", "Iris"])
        tm30 = parse_page(tm([("{{gameabbrev4|HGSS}}", "Prize for defeating [[Morty]], {{gdis|Battle Frontier|IV}}")]))
        self.assertEqual([p[:2] for p in tm30["heartgold"]], [["Morty", "prize"], ["Battle Frontier", "found"]])

    def test_no_markup_left(self):
        for name in FIXTURES:
            for places in parse_page(fixture(name)).values():
                for p in places:
                    self.assertFalse(any(m in p[0] + p[2] for m in ("{{", "}}", "[[", "]]", "<", "''")), (name, p))

    def test_item_list(self):
        names = {n: k for n, k, _ in item_list()}
        self.assertEqual(names["TM78"], "tm")
        self.assertEqual(names["HM03"], "hm")
        self.assertNotIn("TR01", names)
        for n in ("Moon Stone", "Up-Grade", "King's Rock"): self.assertEqual(names[n], "evolution", n)
        for n in ("Leftovers", "Life Orb"): self.assertEqual(names[n], "held", n)
        for n in ("Bicycle", "Super Rod", "Dynamax Band"): self.assertEqual(names[n], "key", n)
        self.assertTrue(200 <= len(names) <= 300, len(names))
        pages = {n: p for n, _, p in item_list()}
        self.assertEqual(pages["Black Belt"], ["Black Belt (item)"])
        self.assertEqual(pages["Card Key"], ["Card Key (Kanto)", "Card Key (Johto)"])


if __name__ == '__main__':
    unittest.main()
