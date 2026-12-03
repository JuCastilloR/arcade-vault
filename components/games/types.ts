// Contrato entre el reproductor y cualquier juego jugable
export interface PlayableGameProps {
  paused: boolean; // lo controla GamePlayer (PAUSA, REANUDAR y FIN)
  onScore: (score: number) => void; // solo cuando cambia
  onLives: (lives: number) => void; // solo cuando cambia
  onLevel: (level: number) => void; // solo cuando cambia
  onGameOver: (finalScore: number) => void; // exactamente una vez por partida
}
