"""The games the app supports, oldest first.

key       PokeAPI version identifier; also the name of the game's data file and storage slot
vg        PokeAPI version-group identifier (moves, TMs, evolution methods)
dexes     regional Pokédex(es) shown as the game's own dex, with a short tag when there are several
extra     extra PokeAPI versions whose encounters belong to this game (Sword/Shield expansions)
sprites   folder under sprites/pokemon/ with pictures from that game's era ('' = the shared pixel set).
          A folder under other/ (3D renders) is drawn smoothly instead of as pixels.
          Red/Blue/Yellow use the Black/White sprites: their own Game Boy sprites are hard to read (owner's choice).
label     (background, letters, outline) colours of the game's name tag, drawn in the app's own lettering
no_items  the game has no held items (Let's Go), whatever its generation
"""

GAMES = [
    # Generation I
    dict(key='red', vg='red-blue', dexes=[('kanto', '')], sprites='versions/generation-v/black-white', label=('#d8312a', '#ffffff', '#5a0a06')),
    dict(key='blue', vg='red-blue', dexes=[('kanto', '')], sprites='versions/generation-v/black-white', label=('#2f5fc4', '#ffffff', '#0b1f52')),
    dict(key='yellow', vg='yellow', dexes=[('kanto', '')], sprites='versions/generation-v/black-white', label=('#f8d030', '#1d1a10', '#ffffff')),
    # Generation II
    dict(key='gold', vg='gold-silver', dexes=[('original-johto', '')], sprites='versions/generation-ii/gold', label=('#c99a2e', '#fff6d6', '#4a3300')),
    dict(key='silver', vg='gold-silver', dexes=[('original-johto', '')], sprites='versions/generation-ii/silver', label=('#c5cbd6', '#1c2230', '#ffffff')),
    dict(key='crystal', vg='crystal', dexes=[('original-johto', '')], sprites='versions/generation-ii/crystal', label=('#6fcbe0', '#0d2a3a', '#ffffff')),
    # Generation III
    dict(key='ruby', vg='ruby-sapphire', dexes=[('hoenn', '')], sprites='versions/generation-iii/ruby-sapphire', label=('#b5122e', '#ffffff', '#3f0410')),
    dict(key='sapphire', vg='ruby-sapphire', dexes=[('hoenn', '')], sprites='versions/generation-iii/ruby-sapphire', label=('#1f4fb3', '#ffffff', '#081a45')),
    dict(key='emerald', vg='emerald', dexes=[('hoenn', '')], sprites='versions/generation-iii/emerald', label=('#13a05a', '#ffffff', '#043a1e')),
    dict(key='firered', vg='firered-leafgreen', dexes=[('kanto', '')], sprites='versions/generation-iii/firered-leafgreen', label=('#f06a1f', '#fff3c4', '#6e1b00')),
    dict(key='leafgreen', vg='firered-leafgreen', dexes=[('kanto', '')], sprites='versions/generation-iii/firered-leafgreen', label=('#5bb83a', '#ffffff', '#1d4a0c')),
    # Generation IV
    dict(key='diamond', vg='diamond-pearl', dexes=[('original-sinnoh', '')], sprites='versions/generation-iv/diamond-pearl', label=('#a9cdea', '#10294a', '#ffffff')),
    dict(key='pearl', vg='diamond-pearl', dexes=[('original-sinnoh', '')], sprites='versions/generation-iv/diamond-pearl', label=('#efc0d2', '#4a1530', '#ffffff')),
    dict(key='platinum', vg='platinum', dexes=[('extended-sinnoh', '')], sprites='versions/generation-iv/platinum', label=('#8d93a3', '#ffffff', '#262a35')),
    dict(key='heartgold', vg='heartgold-soulsilver', dexes=[('updated-johto', '')], sprites='versions/generation-iv/heartgold-soulsilver', label=('#d7a21e', '#fff6d6', '#4a3300')),
    dict(key='soulsilver', vg='heartgold-soulsilver', dexes=[('updated-johto', '')], sprites='versions/generation-iv/heartgold-soulsilver', label=('#b9c3d0', '#18202e', '#ffffff')),
    # Generation V
    dict(key='black', vg='black-white', dexes=[('original-unova', '')], sprites='versions/generation-v/black-white', label=('#16181d', '#ffffff', '#000000')),
    dict(key='white', vg='black-white', dexes=[('original-unova', '')], sprites='versions/generation-v/black-white', label=('#f4f5f7', '#111318', '#ffffff')),
    dict(key='black-2', vg='black-2-white-2', dexes=[('updated-unova', '')], sprites='versions/generation-v/black-white', label=('#1b1e26', '#7fc4ff', '#000000')),
    dict(key='white-2', vg='black-2-white-2', dexes=[('updated-unova', '')], sprites='versions/generation-v/black-white', label=('#f2f2f4', '#e0452b', '#ffffff')),
    # Generation VI
    dict(key='x', vg='x-y', dexes=[('kalos-central', 'C'), ('kalos-coastal', 'Co'), ('kalos-mountain', 'M')], sprites='', label=('#1867b5', '#ffffff', '#062446')),
    dict(key='y', vg='x-y', dexes=[('kalos-central', 'C'), ('kalos-coastal', 'Co'), ('kalos-mountain', 'M')], sprites='', label=('#c81e34', '#ffffff', '#470610')),
    dict(key='omega-ruby', vg='omega-ruby-alpha-sapphire', dexes=[('updated-hoenn', '')], sprites='', label=('#a40f27', '#ffd9a0', '#3a020c')),
    dict(key='alpha-sapphire', vg='omega-ruby-alpha-sapphire', dexes=[('updated-hoenn', '')], sprites='', label=('#1844a6', '#bfe4ff', '#061642')),
    # Generation VII
    dict(key='sun', vg='sun-moon', dexes=[('original-alola', '')], sprites='', label=('#f39a1c', '#ffffff', '#6b3500')),
    dict(key='moon', vg='sun-moon', dexes=[('original-alola', '')], sprites='', label=('#5b48b5', '#ffffff', '#1d1450')),
    dict(key='ultra-sun', vg='ultra-sun-ultra-moon', dexes=[('updated-alola', '')], sprites='', label=('#f2612a', '#ffffff', '#5e1800')),
    dict(key='ultra-moon', vg='ultra-sun-ultra-moon', dexes=[('updated-alola', '')], sprites='', label=('#3346b6', '#ffffff', '#0c1550')),
    dict(key='lets-go-pikachu', vg='lets-go-pikachu-lets-go-eevee', dexes=[('letsgo-kanto', '')], sprites='', no_items=True, label=('#f7d334', '#2a1d05', '#ffffff')),
    dict(key='lets-go-eevee', vg='lets-go-pikachu-lets-go-eevee', dexes=[('letsgo-kanto', '')], sprites='', no_items=True, label=('#b57a3e', '#fff4e0', '#3d2208')),
    # Generation VIII
    dict(key='sword', vg='sword-shield', dexes=[('galar', ''), ('isle-of-armor', 'IA'), ('crown-tundra', 'CT')],
         extra=['the-isle-of-armor-sword', 'the-crown-tundra-sword'], sprites='', label=('#2a79d6', '#ffffff', '#08254d')),
    dict(key='shield', vg='sword-shield', dexes=[('galar', ''), ('isle-of-armor', 'IA'), ('crown-tundra', 'CT')],
         extra=['the-isle-of-armor-shield', 'the-crown-tundra-shield'], sprites='', label=('#c4174a', '#ffffff', '#460518')),
]

# The game everyone's existing team and caught list belong to: the app started as a Pokémon White companion.
LEGACY_GAME = 'white'
