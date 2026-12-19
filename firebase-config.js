// Configuració pública del projecte Firebase (no és cap secret: la protecció la fan les regles de Firestore).
// Si fos null, el botó «Entrar amb Google» no apareixeria i tot es desaria només en aquest navegador.
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyC3oQwnV6eOsT4SCnBf1RYX71wqkCp2RSY",
  authDomain: "flat-hunter-c0c3e.firebaseapp.com",
  projectId: "flat-hunter-c0c3e",
  storageBucket: "flat-hunter-c0c3e.firebasestorage.app",
  messagingSenderId: "787489462285",
  appId: "1:787489462285:web:e6ddb3f7e3ec485d4cdd44"
};
// Client web d'OAuth de Google (Firebase → Authentication → Google → Configuració de l'SDK web).
window.GOOGLE_CLIENT_ID = "787489462285-a51qt4qk51s6ggbgpqh0b0b08qvq5tcg.apps.googleusercontent.com";
