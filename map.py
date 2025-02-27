import pygame
import random
import math
from herbivore import Herbivore
from plant import Plant

# Costanti
SCREEN_WIDTH = 800
SCREEN_HEIGHT = 600
MAP_SIZE = 1000  # Dimensione della mappa (1000x1000 tile)
TILE_BASE_SIZE = 20  # Dimensione base dei tile
MIN_ZOOM = 0.2
MAX_ZOOM = 2.0

DAY_LENGTH = 10000  # Durata del giorno in millisecondi
NIGHT_LENGTH = 7000  # Durata della notte in millisecondi (un po' più breve)



class Tile:
    def __init__(self, x, y):
        # Proprietà del tile
        self.moisture = random.uniform(0, 1)  # Umidità (da 0 a 1)
        self.nutrients = random.uniform(0, 1)  # Nutrienti (da 0 a 1)
        self.x = x
        self.y = y
        
    def get_color(self):
        # Calcola il colore del tile in base alle sue proprietà
        r = int(255 * (1 - self.moisture))
        g = int(255 * self.nutrients)
        b = int(255 * self.moisture)
        
        # Se è un lago (umidità molto alta), appare più blu
        if self.moisture > 0.8:
            r = int(r * 0.5)
            g = int(g * 0.5)
            b = min(255, int(b * 1.2))
        
        return (r, g, b)

class Map:
    def __init__(self, width, height):
        self.width = width
        self.height = height
        self.tiles = {}
        self.plants = []
        self.herbivores = []  # Aggiungi questa lista per gli erbivori
        self.generate_map()
        self.spawn_initial_plants(100)  # Genera 100 piante iniziali
        self.spawn_initial_herbivores(25)  # Genera 25 erbivori iniziali
        
        # Variabili per la navigazione
        self.offset_x = 0
        self.offset_y = 0
        self.zoom = 1.0
        self.dragging = False
        self.last_mouse_pos = (0, 0)
        
        # Variabili di simulazione
        self.simulation_speed = 1  # Cicli di aggiornamento per frame (può essere regolato)
        self.update_counter = 0  # Contatore per gestire la velocità della simulazione
        self.time_since_last_update = 0  # Tempo dall'ultimo aggiornamento
        self.paused = False  # Stato di pausa della simulazione
        
        # Sistema giorno/notte
        self.is_day = True  # Inizia con il giorno
        self.day_time = 0  # Tempo trascorso nel ciclo corrente
        self.day_night_cycle_time = DAY_LENGTH  # Durata attuale del ciclo (giorno o notte)
        self.day_percentage = 0  # Percentuale del ciclo corrente (per animazioni)
        
    def generate_map(self):
        # Generiamo la mappa utilizzando rumore di Perlin per proprietà più naturali
        # Per efficienza, generiamo i tile solo quando necessario
        pass
        
    def get_tile(self, x, y):
        # Ottiene o crea un tile alle coordinate specificate
        key = (x, y)
        if key not in self.tiles:
            # Creiamo il tile solo quando necessario (lazy loading)
            self.tiles[key] = Tile(x, y)
            
            # Usiamo una funzione noise per generare valori correlati
            # Questo dà un aspetto più naturale alla mappa
            scale = 0.05
            self.tiles[key].moisture = (math.sin(x * scale) + math.sin(y * scale) + 2) / 4
            self.tiles[key].nutrients = (math.cos(x * scale * 1.5) + math.cos(y * scale * 1.5) + 2) / 4
            
        return self.tiles[key]
    
    def spawn_initial_plants(self, count):
        """Genera un numero iniziale di piante in posizioni casuali"""
        for _ in range(count):
            # Genera coordinate casuali
            x = random.randint(0, self.width - 1)
            y = random.randint(0, self.height - 1)
            
            # Ottieni il tile corrispondente
            tile = self.get_tile(x, y)
            
            # Verifica che non sia in un lago (umidità troppo alta)
            if tile.moisture < 0.8:
                # Crea una nuova pianta
                plant = Plant(x, y, tile)
                self.plants.append(plant)
    
    def update_day_night_cycle(self, dt):
        """Aggiorna il ciclo giorno/notte"""
        # Incrementa il tempo trascorso nel ciclo corrente
        self.day_time += dt * self.simulation_speed
        
        # Calcola la percentuale di completamento del ciclo corrente
        self.day_percentage = min(1.0, self.day_time / self.day_night_cycle_time)
        
        # Verifica se è tempo di cambiare ciclo
        if self.day_time >= self.day_night_cycle_time:
            # Cambia da giorno a notte o viceversa
            self.is_day = not self.is_day
            self.day_time = 0
            
            # Imposta la durata appropriata per il nuovo ciclo
            if self.is_day:
                self.day_night_cycle_time = DAY_LENGTH
            else:
                self.day_night_cycle_time = NIGHT_LENGTH

    def draw_day_night_indicator(self, surface):
        """Disegna l'indicatore del ciclo giorno/notte in alto al centro"""
        # Dimensione dell'indicatore
        icon_size = 40
        
        # Posizione dell'indicatore (centro superiore dello schermo)
        icon_x = SCREEN_WIDTH // 2 - icon_size // 2
        icon_y = 10
        
        # Disegna il cerchio di sfondo
        bg_color = DARK_BLUE if not self.is_day else (135, 206, 235)  # Azzurro di giorno, blu scuro di notte
        pygame.draw.circle(surface, bg_color, (icon_x + icon_size//2, icon_y + icon_size//2), icon_size//2)
        
        if self.is_day:
            # Disegna il sole
            sun_color = YELLOW
            # Se il giorno sta finendo, il sole diventa più arancione
            if self.day_percentage > 0.7:
                blend_factor = (self.day_percentage - 0.7) / 0.3  # da 0 a 1
                sun_color = (
                    int(YELLOW[0] * (1 - blend_factor) + ORANGE[0] * blend_factor),
                    int(YELLOW[1] * (1 - blend_factor) + ORANGE[1] * blend_factor),
                    int(YELLOW[2] * (1 - blend_factor) + ORANGE[2] * blend_factor)
                )
            
            # Disegna il cerchio del sole
            pygame.draw.circle(surface, sun_color, 
                                (icon_x + icon_size//2, icon_y + icon_size//2), 
                                icon_size//3)
            
            # Aggiungi raggi del sole
            for i in range(8):
                angle = i * (math.pi / 4)
                start_x = icon_x + icon_size//2 + int(math.cos(angle) * (icon_size//3))
                start_y = icon_y + icon_size//2 + int(math.sin(angle) * (icon_size//3))
                end_x = icon_x + icon_size//2 + int(math.cos(angle) * (icon_size//2))
                end_y = icon_y + icon_size//2 + int(math.sin(angle) * (icon_size//2))
                pygame.draw.line(surface, sun_color, (start_x, start_y), (end_x, end_y), 2)
        else:
            # Disegna la luna
            moon_color = (220, 220, 220)  # Grigio chiaro
            
            # Disegna il cerchio della luna
            pygame.draw.circle(surface, moon_color, 
                                (icon_x + icon_size//2, icon_y + icon_size//2), 
                                icon_size//3)
            
            # Crea l'effetto di luna crescente/calante
            shadow_offset = int((0.5 - abs(self.day_percentage - 0.5)) * (icon_size//1.5))
            shadow_x = icon_x + icon_size//2 + shadow_offset
            shadow_y = icon_y + icon_size//2
            
            # Disegna un cerchio più scuro parzialmente sovrapposto per creare la fase lunare
            pygame.draw.circle(surface, DARK_BLUE, 
                                (shadow_x, shadow_y), 
                                icon_size//3)
        
        # Disegna un bordo intorno all'indicatore
        pygame.draw.circle(surface, WHITE, (icon_x + icon_size//2, icon_y + icon_size//2), 
                            icon_size//2, 1)  # Spessore bordo = 1
                            
        # Aggiungi una barra di progresso per il ciclo
        progress_width = 60
        progress_height = 5
        progress_x = SCREEN_WIDTH // 2 - progress_width // 2
        progress_y = icon_y + icon_size + 5
        
        # Sfondo della barra
        pygame.draw.rect(surface, (100, 100, 100), 
                        (progress_x, progress_y, progress_width, progress_height))
        
        # Barra di avanzamento
        progress = int(progress_width * self.day_percentage)
        progress_color = YELLOW if self.is_day else (180, 180, 255)
        pygame.draw.rect(surface, progress_color, 
                        (progress_x, progress_y, progress, progress_height))
                        
        # Testo che indica se è giorno o notte
        cycle_text = "Giorno" if self.is_day else "Notte"
        text_surf = font.render(cycle_text, True, WHITE)
        text_x = SCREEN_WIDTH // 2 - text_surf.get_width() // 2
        text_y = progress_y + progress_height + 5
        surface.blit(text_surf, (text_x, text_y))

    def spawn_initial_herbivores(self, count):
        """Genera un numero iniziale di erbivori in posizioni casuali"""
        for _ in range(count):
            # Genera coordinate casuali
            x = random.randint(0, self.width - 1)
            y = random.randint(0, self.height - 1)
            
            # Ottieni il tile corrispondente
            tile = self.get_tile(x, y)
            
            # Verifica che non sia in un lago (umidità troppo alta)
            if tile.moisture < 0.8:
                # Crea un nuovo erbivoro
                herbivore = Herbivore(x, y, self)
                self.herbivores.append(herbivore)
    
    def update_simulation(self, dt):
        """Aggiorna la simulazione delle piante e degli erbivori"""
        if self.paused:
            return
            
        # Aggiorna il ciclo giorno/notte
        self.update_day_night_cycle(dt)
            
        # Accumula il tempo trascorso
        self.time_since_last_update += dt
        
        # Controlla se è tempo di aggiornare la simulazione
        if self.time_since_last_update < 100:  # Aggiorna ogni 100 ms (regolabile)
            return
            
        self.time_since_last_update = 0
        self.update_counter += 1
        
        # Aggiorna solo ogni N frame in base alla velocità della simulazione
        if self.update_counter % (4 - self.simulation_speed) != 0:
            return
            
        # Lista per le nuove piante nate in questo ciclo
        new_plants = []
        
        # Aggiorna ogni pianta esistente
        for plant in self.plants[:]:  # Copia la lista per evitare problemi durante le modifiche
            if plant.update(self):
                # Prova la riproduzione
                offspring = plant.try_reproduce(self)
                if offspring:
                    new_plants.append(offspring)
            else:
                # Rimuovi le piante morte
                self.plants.remove(plant)
        
        # Aggiungi le nuove piante
        self.plants.extend(new_plants)
        
        # Aggiorna ogni erbivoro esistente
        for herbivore in self.herbivores[:]:  # Copia la lista per evitare problemi durante le modifiche
            # Se l'erbivoro è morto, rimuovilo
            if not herbivore.update(self):
                self.herbivores.remove(herbivore)
        
        # Se ci sono troppe piante, rimuovi alcune delle più deboli (opzionale, per prestazioni)
        if len(self.plants) > 1000:
            # Ordina per salute e rimuovi le piante con salute più bassa
            self.plants.sort(key=lambda p: p.health)
            self.plants = self.plants[200:]  # Mantieni le 800 piante più sane
    
    def handle_event(self, event):
        # Gestisce gli eventi di input
        if event.type == pygame.MOUSEBUTTONDOWN:
            if event.button == 1:  # Tasto sinistro del mouse
                self.dragging = True
                self.last_mouse_pos = event.pos
            elif event.button == 4:  # Rotella del mouse su
                self.zoom = min(MAX_ZOOM, self.zoom * 1.1)
            elif event.button == 5:  # Rotella del mouse giù
                self.zoom = max(MIN_ZOOM, self.zoom / 1.1)
        
        elif event.type == pygame.MOUSEBUTTONUP:
            if event.button == 1:  # Tasto sinistro del mouse
                self.dragging = False
        
        elif event.type == pygame.MOUSEMOTION:
            if self.dragging:
                dx = event.pos[0] - self.last_mouse_pos[0]
                dy = event.pos[1] - self.last_mouse_pos[1]
                self.offset_x += dx
                self.offset_y += dy
                self.last_mouse_pos = event.pos
        
        elif event.type == pygame.KEYDOWN:
            if event.key == pygame.K_SPACE:
                # Pausa/riprendi la simulazione
                self.paused = not self.paused
            elif event.key == pygame.K_UP:
                # Aumenta la velocità della simulazione
                self.simulation_speed = min(3, self.simulation_speed + 1)
            elif event.key == pygame.K_DOWN:
                # Diminuisci la velocità della simulazione
                self.simulation_speed = max(1, self.simulation_speed - 1)
            elif event.key == pygame.K_p:
                # Aggiungi una pianta alla posizione del mouse
                mouse_x, mouse_y = pygame.mouse.get_pos()
                tile_size = int(TILE_BASE_SIZE * self.zoom)
                if tile_size < 1:
                    tile_size = 1
                
                tile_x = int((mouse_x - self.offset_x) / tile_size)
                tile_y = int((mouse_y - self.offset_y) / tile_size)
                
                if 0 <= tile_x < self.width and 0 <= tile_y < self.height:
                    tile = self.get_tile(tile_x, tile_y)
                    if tile.moisture < 0.8:  # Non sui laghi
                        self.plants.append(Plant(tile_x, tile_y, tile))
            elif event.key == pygame.K_h:  # Premi 'H' per aggiungere un erbivoro
                # Aggiungi un erbivoro alla posizione del mouse
                mouse_x, mouse_y = pygame.mouse.get_pos()
                tile_size = int(TILE_BASE_SIZE * self.zoom)
                if tile_size < 1:
                    tile_size = 1
                
                tile_x = int((mouse_x - self.offset_x) / tile_size)
                tile_y = int((mouse_y - self.offset_y) / tile_size)
                
                if 0 <= tile_x < self.width and 0 <= tile_y < self.height:
                    tile = self.get_tile(tile_x, tile_y)
                    if tile.moisture < 0.8:  # Non sui laghi
                        self.herbivores.append(Herbivore(tile_x, tile_y, self))
    
    def draw(self, surface):
            # Calcola quali tile sono visibili sullo schermo
            tile_size = int(TILE_BASE_SIZE * self.zoom)
            if tile_size < 1:
                tile_size = 1
            
            start_x = int((-self.offset_x) / tile_size) - 1
            start_y = int((-self.offset_y) / tile_size) - 1
            end_x = start_x + SCREEN_WIDTH // tile_size + 2
            end_y = start_y + SCREEN_HEIGHT // tile_size + 2
            
            # Limita l'intervallo di rendering
            start_x = max(0, min(start_x, self.width))
            start_y = max(0, min(start_y, self.height))
            end_x = max(0, min(end_x, self.width))
            end_y = max(0, min(end_y, self.height))
            
            # Disegna i tile visibili
            for y in range(start_y, end_y):
                for x in range(start_x, end_x):
                    tile = self.get_tile(x, y)
                    px = int(x * tile_size + self.offset_x)
                    py = int(y * tile_size + self.offset_y)
                    
                    # Disegna il tile solo se è visibile
                    if (px + tile_size > 0 and px < SCREEN_WIDTH and 
                        py + tile_size > 0 and py < SCREEN_HEIGHT):
                        
                        # Adatta il colore del tile in base al ciclo giorno/notte
                        tile_color = list(tile.get_color())
                        
                        # Di notte, i colori sono più scuri
                        if not self.is_day:
                            darkness = 0.4  # Fattore di oscurità notturna
                            tile_color = [int(c * darkness) for c in tile_color]
                        
                        pygame.draw.rect(surface, tile_color, 
                                        (px, py, tile_size, tile_size))
            
            # Disegna le piante visibili
            for plant in self.plants:
                px = int(plant.x * tile_size + self.offset_x)
                py = int(plant.y * tile_size + self.offset_y)
                
                # Verifica che la pianta sia visibile sullo schermo
                if (px + tile_size > 0 and px < SCREEN_WIDTH and 
                    py + tile_size > 0 and py < SCREEN_HEIGHT):
                    
                    # Ottieni informazioni di visualizzazione
                    radius, color = plant.get_display_info()
                    
                    # Di notte, i colori delle piante sono più scuri
                    if not self.is_day:
                        color = (int(color[0] * 0.7), int(color[1] * 0.7), int(color[2] * 0.7))
                    
                    # Se lo zoom è troppo basso, assicurati che la pianta sia comunque visibile
                    if radius < 1:
                        radius = 1
                    
                    # Disegna la pianta come un cerchio
                    center_x = px + tile_size // 2
                    center_y = py + tile_size // 2
                    pygame.draw.circle(surface, color, (center_x, center_y), radius)

            # Dopo aver disegnato le piante, disegna gli erbivori
            for herbivore in self.herbivores:
                px = int(herbivore.x * tile_size + self.offset_x)
                py = int(herbivore.y * tile_size + self.offset_y)
                
                # Verifica che l'erbivoro sia visibile sullo schermo
                if (px + tile_size > 0 and px < SCREEN_WIDTH and 
                    py + tile_size > 0 and py < SCREEN_HEIGHT):
                    
                    # Ottieni informazioni di visualizzazione
                    radius, color = herbivore.get_display_info()
                    
                    # Di notte, i colori degli erbivori sono più scuri
                    if not self.is_day:
                        color = (int(color[0] * 0.7), int(color[1] * 0.7), int(color[2] * 0.7))
                    
                    # Se lo zoom è troppo basso, assicurati che l'erbivoro sia comunque visibile
                    if radius < 1:
                        radius = 1
                    
                    # Disegna l'erbivoro come un cerchio
                    center_x = px + tile_size // 2
                    center_y = py + tile_size // 2
                    pygame.draw.circle(surface, color, (center_x, center_y), radius)
                    
                    # Aggiungi un contorno per differenziare gli erbivori dalle piante
                    pygame.draw.circle(surface, (0, 0, 0), (center_x, center_y), radius, 1)
                    self.draw_herbivore_status(surface)

    def draw_herbivore_status(self, surface):
        """Metodo wrapper che chiama la funzione draw_herbivore_status"""
        herbivore.draw_herbivore_status(surface, self)


