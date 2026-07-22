const express = require("express");
const router = express.Router();
const { Home, About, Menu, GalleryList, OffersList, Contact } = require("../commonControllers/publicController");

router.get("/home", Home);
router.get("/about", About);
router.get("/menu", Menu);
router.get("/gallery", GalleryList);
router.get("/offers", OffersList);
router.get("/contact", Contact);

module.exports = router;
