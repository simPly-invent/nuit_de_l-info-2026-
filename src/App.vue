<template>
  <!-- :key recrée la page à chaque changement d'adresse, sauf d'un wagon à l'autre (meta.cle dans router.js) :
       la scène 3D reste en place, on passe la porte sans temps de chargement et la souris reste capturée -->
  <RouterView :key="$route.meta.cle || $route.fullPath" />
</template>
