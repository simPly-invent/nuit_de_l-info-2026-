<template>
  <!-- :key recrée la page à chaque changement d'adresse, sauf d'un wagon à l'autre (meta.cle dans router.js) :
       la scène 3D reste en place, on passe la porte sans temps de chargement et la souris reste capturée -->
  <RouterView :key="$route.meta.cle || $route.fullPath" />
  <!-- Le jeu hors ligne : s'ouvre par-dessus tout quand le réseau lâche (src/offline_game/) -->
  <JeuHorsLigne />
</template>

<script setup>
// Importé directement (pas en lazy) : il doit pouvoir s'ouvrir sans rien télécharger
import JeuHorsLigne from './offline_game/JeuHorsLigne.vue'
</script>
