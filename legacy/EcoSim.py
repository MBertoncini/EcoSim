import pygame
import time
from map import Map
# Inizializzazione di pygame
pygame.init()

# Costanti
SCREEN_WIDTH = 800
SCREEN_HEIGHT = 600
MAP_SIZE = 1000  # Dimensione della mappa (1000x1000 tile)


# Colori
BLACK = (0, 0, 0)
WHITE = (255, 255, 255)
BLUE = (0, 0, 255)
GREEN = (0, 255, 0)
RED = (255, 0, 0)
YELLOW = (255, 255, 0)
ORANGE = (255, 165, 0)
DARK_BLUE = (25, 25, 112)

# Inizializzazione dello schermo
screen = pygame.display.set_mode((SCREEN_WIDTH, SCREEN_HEIGHT))
pygame.display.set_caption("Mappa Zoomabile - Uso: Scroll per zoom, Trascina con mouse per navigare")
font = pygame.font.SysFont(None, 24)



def show_info(surface, game_map):
    # Mostra informazioni sullo zoom e sulla posizione
    info_text = f"Zoom: {game_map.zoom:.2f}x | Offset: ({game_map.offset_x:.0f}, {game_map.offset_y:.0f})"
    info_surf = font.render(info_text, True, WHITE)
    
    # Crea un rettangolo semi-trasparente per lo sfondo
    info_bg = pygame.Surface((info_surf.get_width() + 10, info_surf.get_height() + 10))
    info_bg.fill(BLACK)
    info_bg.set_alpha(150)
    
    # Posiziona testo e sfondo
    surface.blit(info_bg, (10, 10))
    surface.blit(info_surf, (15, 15))
    
    # Mostra stato della simulazione
    sim_state = "PAUSA" if game_map.paused else f"Velocità: {game_map.simulation_speed}x"
    cycle_state = "Giorno" if game_map.is_day else "Notte"
    sim_text = f"Piante: {len(game_map.plants)} | Erbivori: {len(game_map.herbivores)} | {sim_state} | {cycle_state}: {int(game_map.day_percentage * 100)}%"
    sim_surf = font.render(sim_text, True, WHITE)
    sim_bg = pygame.Surface((sim_surf.get_width() + 10, sim_surf.get_height() + 10))
    sim_bg.fill(BLACK)
    sim_bg.set_alpha(150)
    
    surface.blit(sim_bg, (10, 50))
    surface.blit(sim_surf, (15, 55))
    
    # Mostra istruzioni per l'uso
    help_text = "Mouse: zoom/navigazione | SPAZIO: pausa | ↑/↓: velocità | P: pianta | H: erbivoro"
    help_surf = font.render(help_text, True, WHITE)
    help_bg = pygame.Surface((help_surf.get_width() + 10, help_surf.get_height() + 10))
    help_bg.fill(BLACK)
    help_bg.set_alpha(150)
    
    surface.blit(help_bg, (10, SCREEN_HEIGHT - 40))
    surface.blit(help_surf, (15, SCREEN_HEIGHT - 35))

def show_tile_info(surface, game_map):
    # Mostra informazioni sul tile sotto il cursore
    mouse_x, mouse_y = pygame.mouse.get_pos()
    
    # Calcola quale tile è sotto il cursore
    tile_size = int(TILE_BASE_SIZE * game_map.zoom)
    if tile_size < 1:
        tile_size = 1
    
    tile_x = int((mouse_x - game_map.offset_x) / tile_size)
    tile_y = int((mouse_y - game_map.offset_y) / tile_size)
    
    # Verifica che il tile sia all'interno della mappa
    if 0 <= tile_x < game_map.width and 0 <= tile_y < game_map.height:
        tile = game_map.get_tile(tile_x, tile_y)
        
        # Prepara il testo informativo di base
        terrain_type = "Lago" if tile.moisture > 0.8 else "Terreno"
        base_info = f"Tile ({tile_x}, {tile_y}) | {terrain_type} | Umidità: {tile.moisture:.2f} | Nutrienti: {tile.nutrients:.2f}"
        
        # Cerca piante in questo tile
        plants_in_tile = [p for p in game_map.plants if p.x == tile_x and p.y == tile_y]

        # Combina le informazioni
        if plants_in_tile:
            plant = plants_in_tile[0]  # Mostra info sulla prima pianta trovata
            plant_info = f" | Pianta: Età={plant.age}/{plant.max_age}, Salute={plant.health:.1f}, Dim={plant.size:.1f}, Energia={plant.energy_reserve:.1f}"
            info_text = base_info + plant_info
        else:
            info_text = base_info

        # Cerca erbivori in questo tile
        herbivores_in_tile = [h for h in game_map.herbivores if int(h.x) == tile_x and int(h.y) == tile_y]

        # Combina le informazioni
        if herbivores_in_tile:
            herbivore = herbivores_in_tile[0]  # Mostra info sul primo erbivoro trovato
            herb_info = f" | Erbivoro: G={herbivore.gender[:1]}, Età={herbivore.age}/{herbivore.max_age}, Salute={herbivore.health:.1f}, Fame={herbivore.hunger:.1f}, Sete={herbivore.thirst:.1f}"
            if plants_in_tile:
                info_text = base_info + plant_info + herb_info
            else:
                info_text = base_info + herb_info
        elif plants_in_tile:
            info_text = base_info + plant_info
        else:
            info_text = base_info
        
        info_surf = font.render(info_text, True, WHITE)
        
        # Crea un rettangolo semi-trasparente per lo sfondo
        info_bg = pygame.Surface((info_surf.get_width() + 10, info_surf.get_height() + 10))
        info_bg.fill(BLACK)
        info_bg.set_alpha(150)
        
        # Posiziona testo e sfondo
        surface.blit(info_bg, (10, 90))
        surface.blit(info_surf, (15, 95))

def main():
    game_map = Map(MAP_SIZE, MAP_SIZE)
    clock = pygame.time.Clock()
    running = True
    last_time = time.time() * 1000  # Tempo in millisecondi
    
    while running:
        # Calcola il delta time
        current_time = time.time() * 1000
        dt = current_time - last_time
        last_time = current_time
        
        # Gestione degli eventi
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.KEYDOWN:
                if event.key == pygame.K_ESCAPE:
                    running = False
            
            game_map.handle_event(event)
        
        # Aggiorna la simulazione
        game_map.update_simulation(dt)
        
        # Aggiornamento dello schermo
        screen.fill(BLACK)
        game_map.draw(screen)
        game_map.draw_herbivore_status(screen)
        game_map.draw_day_night_indicator(screen)
        show_info(screen, game_map)
        show_tile_info(screen, game_map)
        pygame.display.flip()
        
        # Limita il framerate
        clock.tick(60)
    
    pygame.quit()

if __name__ == "__main__":
    main()