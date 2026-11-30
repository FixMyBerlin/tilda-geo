-- TILDA types of speed limits that follow from a sign or the kind of area, not from a number
-- in OSM, and their speed in km/h.
return {
  urban = 50, -- Regelgeschwindigkeit innerorts
  rural = 100, -- Regelgeschwindigkeit außerorts
  zone50 = 50,
  zone30 = 30,
  zone20 = 20,
  zone10 = 10,
  bicycle_road = 30, -- Fahrradstraße und Fahrradzone (Zeichen 244.1, 244.3)
  walk = 7, -- Schrittgeschwindigkeit: verkehrsberuhigter Bereich, Fußgängerzone
}
