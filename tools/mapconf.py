"""The 3D map's extent, projection and 1917 rules, shared by the map tools.

The detailed city (buildings, streets, water) covers CORE: from the Petrograd Side yunker schools
to Smolny, and from the Finland Station down to the Nicolai and Tsarskoye Selo stations. SOUTH adds the
quarter below it with the Baltic and Warsaw stations, a second part built on its own (build/south.json), so
that the city's own data stays as it is. Reed's places outside both (the southern gates, the front, Moscow)
are pins on the plain.
"""
import math

CORE = (30.280, 59.917, 30.405, 59.962)   # W, S, E, N
SOUTH = (30.2835, 59.9025, 30.3235, 59.917)   # its north edge is CORE's south edge
PARTS = {'core': (CORE, 'osm_raw'), 'south': (SOUTH, 'osm_south')}   # a part's extent, and the cache folder of its tiles
ORIGIN = (59.9395, 30.3425)               # local (0, 0), lat/lon: the middle of the core
KX = math.cos(math.radians(ORIGIN[0])) * 111320.0
KY = 110574.0 + (111694.0 - 110574.0) * (ORIGIN[0] / 90.0)


def P(lat, lon):
    """lat/lon -> local metres (x east, y north) around ORIGIN."""
    return ((lon - ORIGIN[1]) * KX, (lat - ORIGIN[0]) * KY)


def extent_m(part='core'):
    w, s, e, n = PARTS[part][0]
    x0, y0 = P(s, w)
    x1, y1 = P(n, e)
    return x0, y0, x1, y1


# Bridges standing today that did not stand in November 1917. Matched against the names of ways
# and relations tagged as bridges only, so streets that merely share a name are kept.
# What stands in the southern part today and cannot have stood in 1917: a building dated later in OpenStreetMap (by any of three tags),
# one of more than seven storeys, and those listed here, which carry no date there: the metro's hall of 1955 beside
# the Baltic Station, and the shops, offices and flats round the two stations.
LATER_LEVELS = 7
LATER = {'relation/2210359', 'relation/2210358', 'way/56072887', 'way/150456800', 'way/56072885'}
# storeys where today's are not those of 1917: the Warsaw Station's two long wings had two
LEVELS_1917 = {'way/31018309': 2}
# The Warsaw Station's tracks are gone and flats stand on them; nothing is drawn on this strip south of it (metres,
# x0, y0, x1, y1), and the map draws its own tracks there.
WARSAW_YARD = (-2010, -4130, -1890, -3772)
WARSAW_TRACKS = [[(x, -3700), (x, -4123)] for x in (-1977, -1971, -1963, -1957, -1949)]

NOT_IN_1917 = ('Бетанкура', 'Александра Невского')
