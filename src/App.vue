<template>
  <!-- :key recrée la page à chaque changement d'adresse (ex : /wagon/1 → /wagon/2) -->
  <RouterView :key="$route.fullPath" />
</template>
