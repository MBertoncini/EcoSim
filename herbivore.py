import random
import math
import pygame
from plant import Plant

class Herbivore:
    def __init__(self, x, y, map_obj):
        # Posizione dell'erbivoro
        self.x = x
        self.y = y
        self.map_obj = map_obj
        
        # Attributi dell'erbivoro
        self.age = 0  # Età in cicli di aggiornamento
        self.size = random.uniform(1.5, 2.5)  # Dimensione iniziale
        self.health = 100.0  # Salute iniziale
        self.max_age = random.randint(100, 200)  # Età massima variabile
        self.dead = False
        
        # Attributi di movimento e comportamento
        self.speed = random.uniform(0.8, 1.2)  # Velocità di movimento
        self.vision_range = random.randint(5, 8)  # Quanti tile può vedere intorno
        self.direction = random.uniform(0, 2 * math.pi)  # Direzione attuale in radianti
        self.direction_change_cooldown = 0  # Timer per il cambio di direzione
        
        # Bisogni
        self.hunger = random.uniform(20, 50)  # Da 0 (sazio) a 100 (affamato)
        self.thirst = random.uniform(20, 50)  # Da 0 (dissetato) a 100 (assetato)
        self.reproduction_desire = 0  # Da 0 a 100
        
        # Riproduzione
        self.gender = random.choice(["male", "female"])
        self.maturity = random.uniform(0.5, 1.0)  # Da 0 (immaturo) a 1 (maturo)
        self.pregnancy = 0  # Da 0 a 1, solo per femmine
        self.is_pregnant = False
        self.pregnancy_duration = 30  # Durata della gravidanza in cicli
        self.reproduction_cooldown = 0  # Cicli prima di potersi riprodurre
        
        # Stato comportamentale
        self.state = "wandering"  # "wandering", "seeking_food", "seeking_water", "seeking_mate", "fleeing"
        self.target = None  # Obiettivo attuale (pianta, acqua, partner)
        self.target_x = None  # Coordinate di destinazione
        self.target_y = None
        
        # Colore base con variazioni casuali
        base_color = (139, 69, 19)  # Marrone
        color_variation = 30
        self.color = (
            max(0, min(255, base_color[0] + random.randint(-color_variation, color_variation))),
            max(0, min(255, base_color[1] + random.randint(-color_variation, color_variation))),
            max(0, min(255, base_color[2] + random.randint(-color_variation, color_variation)))
        )
    
    def update(self, map_obj):
        if self.dead:
            return False  # Ritorna False se l'erbivoro è morto
        
        # Invecchiamento
        self.age += 1
        
        # Aumenta fame e sete con il tempo
        self.hunger = min(100, self.hunger + 0.2)
        self.thirst = min(100, self.thirst + 0.3)
        
        # Aggiorna il desiderio di riproduzione
        if self.maturity >= 1 and self.health > 70 and self.hunger < 50 and self.thirst < 50:
            self.reproduction_desire = min(100, self.reproduction_desire + 0.5)
        
        # Gestisci la gravidanza
        if self.is_pregnant:
            self.pregnancy += 1
            if self.pregnancy >= self.pregnancy_duration:
                self.give_birth(map_obj)
        
        # Diminuisci il cooldown di riproduzione
        if self.reproduction_cooldown > 0:
            self.reproduction_cooldown -= 1
        
        # Gestisci il comportamento in base alle esigenze
        self.choose_behavior(map_obj)
        self.execute_behavior(map_obj)
        
        # Effetti della fame e della sete sulla salute
        if self.hunger > 80:
            self.health -= 0.5
        if self.thirst > 90:
            self.health -= 1.0
        
        # Morte per fame, sete, età o malattia
        if self.health <= 0 or self.age >= self.max_age:
            self.dead = True
            return False
        
        return True  # Erbivoro ancora vivo
    
    def choose_behavior(self, map_obj):
        """Sceglie un comportamento in base alle esigenze attuali"""
        # Priorità: Sete > Fame > Riproduzione > Vagare
        
        # Decrementa il cooldown per il cambio di direzione
        if self.direction_change_cooldown > 0:
            self.direction_change_cooldown -= 1
        
        # Controlla se siamo assetati
        if self.thirst > 70:
            self.state = "seeking_water"
            # Cerca il punto con maggiore umidità in un raggio di visione
            self.find_water(map_obj)
            return
        
        # Controlla se siamo affamati
        elif self.hunger > 60:
            self.state = "seeking_food"
            # Cerca la pianta più vicina
            self.find_plant(map_obj)
            return
        
        # Controlla se vogliamo riprodurci
        elif (self.reproduction_desire > 80 and self.reproduction_cooldown == 0 and 
              self.maturity >= 1 and self.health > 70):
            self.state = "seeking_mate"
            # Cerca un partner
            self.find_mate(map_obj)
            return
        
        # Se non abbiamo altre esigenze, vaga casualmente
        if self.state != "wandering" or self.direction_change_cooldown == 0:
            self.state = "wandering"
            self.target = None
            self.target_x = None
            self.target_y = None
            # Cambia direzione casualmente
            self.direction = random.uniform(0, 2 * math.pi)
            self.direction_change_cooldown = random.randint(5, 15)
    
    def execute_behavior(self, map_obj):
        """Esegue il comportamento corrente"""
        if self.state == "wandering":
            # Muoviti nella direzione corrente
            self.move_in_direction(map_obj)
        
        elif self.state == "seeking_food" and self.target:
            if isinstance(self.target, Plant):
                # Se siamo abbastanza vicini alla pianta, mangiala
                if abs(self.x - self.target.x) <= 1 and abs(self.y - self.target.y) <= 1:
                    self.eat_plant(self.target)
                    self.target = None
                else:
                    # Altrimenti, muoviti verso la pianta
                    self.move_towards(self.target.x, self.target.y, map_obj)
        
        elif self.state == "seeking_water" and self.target_x is not None:
            # Se siamo arrivati all'acqua, beviamo
            if abs(self.x - self.target_x) <= 1 and abs(self.y - self.target_y) <= 1:
                self.drink(map_obj)
                self.target_x = None
                self.target_y = None
            else:
                # Altrimenti, muoviti verso l'acqua
                self.move_towards(self.target_x, self.target_y, map_obj)
        
        elif self.state == "seeking_mate" and self.target:
            if isinstance(self.target, Herbivore):
                # Se siamo abbastanza vicini al partner, riproduci
                if abs(self.x - self.target.x) <= 1 and abs(self.y - self.target.y) <= 1:
                    self.mate_with(self.target)
                    self.target = None
                else:
                    # Altrimenti, muoviti verso il partner
                    self.move_towards(self.target.x, self.target.y, map_obj)
    
    def move_in_direction(self, map_obj):
        """Muove l'erbivoro nella direzione corrente"""
        # Calcola nuovo x e y in base alla direzione e velocità
        new_x = self.x + math.cos(self.direction) * self.speed
        new_y = self.y + math.sin(self.direction) * self.speed
        
        # Verifica che la nuova posizione sia valida
        if self.is_valid_position(new_x, new_y, map_obj):
            self.x = new_x
            self.y = new_y
        else:
            # Se la posizione non è valida, cambia direzione
            self.direction = random.uniform(0, 2 * math.pi)
    
    def move_towards(self, target_x, target_y, map_obj):
        """Muove l'erbivoro verso la posizione target"""
        # Calcola la direzione verso il target
        dx = target_x - self.x
        dy = target_y - self.y
        distance = math.sqrt(dx * dx + dy * dy)
        
        # Evita divisione per zero
        if distance > 0:
            dx /= distance
            dy /= distance
        
        # Calcola la nuova posizione
        new_x = self.x + dx * self.speed
        new_y = self.y + dy * self.speed
        
        # Verifica che la nuova posizione sia valida
        if self.is_valid_position(new_x, new_y, map_obj):
            self.x = new_x
            self.y = new_y
        else:
            # Se la posizione non è valida, cambia direzione leggermente
            self.direction = math.atan2(dy, dx) + random.uniform(-0.5, 0.5)
            self.move_in_direction(map_obj)
    
    def is_valid_position(self, x, y, map_obj):
        """Verifica se una posizione è valida (all'interno della mappa e non in acqua profonda)"""
        # Controlla che sia all'interno dei confini della mappa
        if x < 0 or x >= map_obj.width or y < 0 or y >= map_obj.height:
            return False
        
        # Controlla che non sia in acqua profonda (umidità troppo alta)
        tile = map_obj.get_tile(int(x), int(y))
        if tile.moisture > 0.85:  # Laghi profondi sono inaccessibili
            return False
        
        return True
    
    def find_plant(self, map_obj):
        """Trova la pianta più vicina in un raggio di visione"""
        best_plant = None
        best_distance = float('inf')
        
        # Controlla in un quadrato intorno all'erbivoro
        for y in range(int(self.y) - self.vision_range, int(self.y) + self.vision_range + 1):
            for x in range(int(self.x) - self.vision_range, int(self.x) + self.vision_range + 1):
                # Verifica che le coordinate siano valide
                if 0 <= x < map_obj.width and 0 <= y < map_obj.height:
                    # Cerca piante in questa posizione
                    for plant in map_obj.plants:
                        if plant.x == x and plant.y == y and plant.size > 1.5 and not plant.dead:
                            # Calcola la distanza
                            distance = math.sqrt((self.x - x) ** 2 + (self.y - y) ** 2)
                            # Se è più vicina e all'interno del campo visivo
                            if distance <= self.vision_range and distance < best_distance:
                                best_plant = plant
                                best_distance = distance
        
        # Imposta la pianta come target
        self.target = best_plant
    
    def find_water(self, map_obj):
        """Trova il punto con maggiore umidità in un raggio di visione"""
        best_x, best_y = None, None
        best_moisture = 0.5  # Soglia minima di umidità
        
        # Controlla in un quadrato intorno all'erbivoro
        for y in range(int(self.y) - self.vision_range, int(self.y) + self.vision_range + 1):
            for x in range(int(self.x) - self.vision_range, int(self.x) + self.vision_range + 1):
                # Verifica che le coordinate siano valide
                if 0 <= x < map_obj.width and 0 <= y < map_obj.height:
                    # Ottieni l'umidità del tile
                    tile = map_obj.get_tile(x, y)
                    moisture = tile.moisture
                    
                    # Calcola la distanza
                    distance = math.sqrt((self.x - x) ** 2 + (self.y - y) ** 2)
                    
                    # Se è all'interno del campo visivo e ha umidità sufficiente
                    if distance <= self.vision_range and moisture > best_moisture:
                        best_moisture = moisture
                        best_x, best_y = x, y
        
        # Imposta le coordinate dell'acqua come target
        self.target_x, self.target_y = best_x, best_y
    
    def find_mate(self, map_obj):
        """Trova un potenziale partner in un raggio di visione"""
        best_mate = None
        best_distance = float('inf')
        
        # Cerca altri erbivori nel range di visione
        for herbivore in map_obj.herbivores:
            # Salta se siamo noi stessi o il partner non è adatto
            if (herbivore == self or herbivore.dead or
                (self.gender == "male" and herbivore.gender != "female") or
                (self.gender == "female" and herbivore.gender != "male") or
                herbivore.maturity < 1 or herbivore.reproduction_desire < 60 or
                (herbivore.gender == "female" and herbivore.is_pregnant)):
                continue
            
            # Calcola la distanza
            distance = math.sqrt((self.x - herbivore.x) ** 2 + (self.y - herbivore.y) ** 2)
            
            # Se è all'interno del campo visivo ed è il più vicino
            if distance <= self.vision_range and distance < best_distance:
                best_mate = herbivore
                best_distance = distance
        
        # Imposta il partner come target
        self.target = best_mate
    
    def eat_plant(self, plant):
        """Mangia una pianta"""
        if not plant.dead:
            # Calcola l'energia ottenuta in base alla dimensione della pianta
            energy = plant.size * 5
            
            # Riduci la fame
            self.hunger = max(0, self.hunger - energy)
            
            # Riduci la dimensione della pianta o uccidila
            plant.size -= 1.0
            plant.health -= 30
            
            # Se la pianta diventa troppo piccola, considerala morta
            if plant.size < 0.5 or plant.health <= 0:
                plant.dead = True
    
    def drink(self, map_obj):
        """Bevi acqua"""
        # Ottieni l'umidità del tile attuale
        tile = map_obj.get_tile(int(self.x), int(self.y))
        moisture = tile.moisture
        
        # Riduci la sete in base all'umidità
        drink_amount = moisture * 50
        self.thirst = max(0, self.thirst - drink_amount)
    
    def mate_with(self, partner):
        """Accoppiati con un altro erbivoro"""
        # Verifica che le condizioni siano adatte
        if (self.gender == "male" and partner.gender == "female" and
            not partner.is_pregnant and partner.maturity >= 1 and
            partner.reproduction_desire > 60):
            
            # La femmina diventa gravida
            partner.is_pregnant = True
            partner.pregnancy = 0
            
            # Resetta il desiderio di riproduzione
            self.reproduction_desire = 0
            partner.reproduction_desire = 0
            
            # Imposta il cooldown di riproduzione
            self.reproduction_cooldown = 30
            partner.reproduction_cooldown = 30
        
        elif (self.gender == "female" and partner.gender == "male" and
              not self.is_pregnant and partner.maturity >= 1 and
              self.reproduction_desire > 60):
            
            # Diventa gravida
            self.is_pregnant = True
            self.pregnancy = 0
            
            # Resetta il desiderio di riproduzione
            self.reproduction_desire = 0
            partner.reproduction_desire = 0
            
            # Imposta il cooldown di riproduzione
            self.reproduction_cooldown = 30
            partner.reproduction_cooldown = 30
    
    def give_birth(self, map_obj):
        """Genera nuovi erbivori"""
        # Resetta lo stato di gravidanza
        self.is_pregnant = False
        self.pregnancy = 0
        
        # Determina il numero di cuccioli (1-3)
        num_offspring = random.randint(1, 3)
        
        # Crea i cuccioli
        for _ in range(num_offspring):
            # Genera una posizione casuale vicino alla madre
            angle = random.uniform(0, 2 * math.pi)
            distance = random.uniform(1, 2)
            new_x = self.x + math.cos(angle) * distance
            new_y = self.y + math.sin(angle) * distance
            
            # Assicurati che la posizione sia valida
            if self.is_valid_position(new_x, new_y, map_obj):
                # Crea il nuovo erbivoro
                baby = Herbivore(new_x, new_y, map_obj)
                
                # Imposta attributi specifici per il cucciolo
                baby.size = self.size * 0.5
                baby.maturity = 0.1
                baby.health = 100.0
                
                # Aggiungi il cucciolo alla mappa
                map_obj.herbivores.append(baby)
    
    def get_display_info(self):
        """Restituisce informazioni per visualizzare l'erbivoro"""
        # Calcola il raggio di visualizzazione in base alla dimensione
        radius = int(max(3, self.size * 2))
        
        # Calcola il colore in base alla salute
        r = self.color[0]
        g = self.color[1]
        b = self.color[2]
        
        # Aggiusta i colori in base alla salute
        health_factor = self.health / 100
        color = (
            min(255, int(r + (100 - self.health))),
            min(255, int(g * health_factor)),
            min(255, int(b * health_factor))
        )
        
        return radius, color

    def draw_herbivore_status(surface, game_map):
        """Disegna indicatori di stato sopra gli erbivori per mostrare il loro comportamento attuale"""
        # Calcola quali erbivori sono visibili sullo schermo
        tile_size = int(TILE_BASE_SIZE * game_map.zoom)
        if tile_size < 1:
            tile_size = 1
        
        for herbivore in game_map.herbivores:
            px = int(herbivore.x * tile_size + game_map.offset_x)
            py = int(herbivore.y * tile_size + game_map.offset_y)
            
            # Verifica che l'erbivoro sia visibile sullo schermo
            if (px + tile_size > 0 and px < SCREEN_WIDTH and 
                py + tile_size > 0 and py < SCREEN_HEIGHT):
                
                # Ottieni il raggio dell'erbivoro
                radius, _ = herbivore.get_display_info()
                
                # Determina il colore dell'indicatore in base allo stato
                if herbivore.state == "seeking_food":
                    indicator_color = (255, 165, 0)  # Arancione per la ricerca di cibo
                elif herbivore.state == "seeking_water":
                    indicator_color = (0, 191, 255)  # Blu chiaro per la ricerca d'acqua
                elif herbivore.state == "seeking_mate":
                    indicator_color = (255, 20, 147)  # Rosa per la ricerca del partner
                elif herbivore.state == "fleeing":
                    indicator_color = (255, 0, 0)  # Rosso per la fuga
                else:  # wandering
                    indicator_color = (144, 238, 144)  # Verde chiaro per il vagabondaggio
                
                # Disegna un piccolo indicatore sopra l'erbivoro
                center_x = px + tile_size // 2
                center_y = py + tile_size // 2 - radius - 2
                
                # Solo se lo zoom è sufficiente per vedere i dettagli
                if game_map.zoom >= 0.5:
                    pygame.draw.circle(surface, indicator_color, (center_x, center_y), 2)
                    
                    # Disegna un indicatore di genere
                    gender_offset = 4
                    if herbivore.gender == "male":
                        # Simbolo maschile (cerchio con freccia)
                        pygame.draw.circle(surface, (0, 0, 255), (center_x + gender_offset, center_y), 2, 1)
                    else:  # female
                        # Simbolo femminile (cerchio con croce)
                        pygame.draw.circle(surface, (255, 0, 255), (center_x + gender_offset, center_y), 2, 1)
                    
                    # Se è incinta, aggiungi un indicatore
                    if herbivore.is_pregnant:
                        pygame.draw.circle(surface, (255, 255, 0), (center_x - gender_offset, center_y), 2)
