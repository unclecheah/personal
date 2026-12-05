import "./auth.scss";
import AuthClient from "./AuthClient.js";
import LoginPage from "./LoginPage.js";
import cubeOverlay from "./vendor/cubeOverlay/cubeOverlay.js";

const page = new LoginPage(document.querySelector(".auth-card"), new AuthClient(), cubeOverlay);
await page.start();
