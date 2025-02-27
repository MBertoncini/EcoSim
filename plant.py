import random

class Plant:
    def __init__(self, x, y, tile):
        # Posizione della pianta
        self.x = x
        self.y = y
        self.tile = tile
        
        # Attributi della pianta
        self.age = 0  # Età in cicli di aggiornamento
        self.size = 1.0  # Dimensione iniziale
        self.health = 100.0  # Salute iniziale
        self.reproduction_cooldown = 0  # Cicli prima di potersi riprodurre
        self.max_age = random.randint(40, 100)  # Età massima variabile
        self.growth_rate = random.uniform(0.05, 0.2)  # Tasso di crescita
        self.color = (0, random.randint(100, 180), 0)  # Colore base verde con varianza
        self.dead = False
        
        # Attributi per il ciclo giorno/notte
        self.energy_reserve = random.uniform(50, 100)  # Riserva di energia (fotosintesi)
        self.night_resistance = random.uniform(0.6, 0.9)  # Resistenza alla notte (consumo energia)
        
    def update(self, map_obj):
        if self.dead:
            return False  # Ritorna False se la pianta è morta
        
        # Invecchiamento
        self.age += 1
        
        # Controlla le condizioni ambientali
        moisture = self.tile.moisture
        nutrients = self.tile.nutrients
        
        # Calcola il fattore di crescita basato sulle condizioni
        # Troppe umidità (0.8+) è dannosa (lago), valore ottimale intorno a 0.6-0.7
        moisture_factor = 1.0 - abs(moisture - 0.65) * 2 if moisture < 0.8 else 0.1
        nutrient_factor = nutrients * 1.5  # Più nutrienti = crescita migliore
        
        growth_factor = moisture_factor * nutrient_factor
        
        # Applica l'effetto del ciclo giorno/notte
        if map_obj.is_day:
            # Durante il giorno, la pianta può fare fotosintesi e crescere
            day_factor = 1.0
            # Accumula energia (limitata a un massimo)
            self.energy_reserve = min(150, self.energy_reserve + 2 * growth_factor)
        else:
            # Durante la notte, la pianta consuma energia e cresce meno
            day_factor = 0.2
            # Consuma energia (influenzato dalla resistenza alla notte)
            self.energy_reserve -= (1.0 - self.night_resistance) * 3
        
        # Se l'energia scende troppo, la pianta soffre
        if self.energy_reserve <= 0:
            self.health -= 5  # Danno per mancanza di energia
            self.energy_reserve = 0
        
        # Aggiorna salute e dimensione in base alle condizioni
        health_change = (growth_factor - 0.3) * 10 * day_factor  # Valori bassi possono causare danni
        self.health = max(0, min(100, self.health + health_change))
        
        # Crescita o riduzione delle dimensioni (influenzata dal giorno/notte)
        if self.health > 40 and self.energy_reserve > 20:
            self.size += self.growth_rate * growth_factor * day_factor
            # Consuma energia per crescere
            self.energy_reserve -= 0.5 * day_factor
        else:
            self.size -= 0.05  # Riduzione per piante malsane
        
        # Limita le dimensioni
        self.size = max(0.2, min(5.0, self.size))
        
        # Controllo morte per vecchiaia, salute troppo bassa o energia esaurita
        if self.age > self.max_age or self.health < 10 or self.size < 0.3:
            self.dead = True
            return False
        
        # Gestisci la riproduzione
        if self.reproduction_cooldown > 0:
            self.reproduction_cooldown -= 1
        
        return True  # Pianta ancora viva
    
    def try_reproduce(self, map_obj):
        # Controlla se la pianta può riprodursi (età, salute, energia e cooldown)
        if (self.dead or self.age < 15 or self.health < 60 or 
            self.reproduction_cooldown > 0 or self.size < 2.0 or self.energy_reserve < 40):
            return None
        
        # Durante la notte, la probabilità di riproduzione è molto bassa
        if not map_obj.is_day and random.random() > 0.1:
            return None
        
        # Prova a riprodursi con una probabilità basata sulla salute
        if random.random() > self.health / 200:  # 50% di probabilità a salute massima
            return None
        
        # Trova una posizione vicina per la nuova pianta
        for _ in range(10):  # Tenta al massimo 10 volte
            offset_x = random.randint(-3, 3)
            offset_y = random.randint(-3, 3)
            
            # Evita di posizionare la nuova pianta nello stesso tile
            if offset_x == 0 and offset_y == 0:
                continue
                
            new_x = self.x + offset_x
            new_y = self.y + offset_y
            
            # Verifica che le coordinate siano valide
            if (0 <= new_x < map_obj.width and 0 <= new_y < map_obj.height):
                new_tile = map_obj.get_tile(new_x, new_y)
                
                # Verifica che non sia in un lago e che abbia condizioni sufficienti
                if new_tile.moisture < 0.8 and new_tile.nutrients > 0.2:
                    # Crea una nuova pianta (con possibile mutazione)
                    new_plant = Plant(new_x, new_y, new_tile)
                    
                    # Applica alcune mutazioni ereditate
                    new_plant.growth_rate = max(0.01, min(0.3, self.growth_rate + random.uniform(-0.05, 0.05)))
                    new_plant.max_age = max(20, min(120, self.max_age + random.randint(-10, 10)))
                    new_plant.night_resistance = max(0.4, min(0.95, self.night_resistance + random.uniform(-0.1, 0.1)))
                    
                    # La riproduzione consuma energia
                    self.energy_reserve -= 30
                    
                    # Imposta il cooldown di riproduzione
                    self.reproduction_cooldown = 20
                    
                    return new_plant
        
        return None
        
    def get_display_info(self):
        # Calcola il raggio di visualizzazione in base alla dimensione
        radius = int(max(2, self.size * 2))
        
        # Calcola il colore in base alla salute
        r = int((100 - self.health) * 2.0)  # Più rosso quando è meno sana
        g = int(self.color[1] * (self.health / 100))  # Verde base modificato dalla salute
        b = self.color[2]
        color = (min(255, r), min(255, g), min(255, b))
        
        return radius, color