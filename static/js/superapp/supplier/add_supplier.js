document.getElementById("add-address-delivery").addEventListener("click", function () {
    const deliveryFieldset = document.getElementById("address-delivery");
    const addBtn = document.getElementById("add-address-delivery");

    // Vérifie si les champs existent déjà
    if (!deliveryFieldset.querySelector(".form-group")) {
        deliveryFieldset.innerHTML += `
            <div class="form-group">
                <label for="delivery_address">Adresse de livraison</label>
                <input type="text" name="delivery_address" id="delivery_address" class="form-control">
            </div>
            <div class="form-group">
                <label for="delivery_address_complement">Complément d’adresse</label>
                <input type="text" name="delivery_address_complement" id="delivery_address_complement" class="form-control">
            </div>
            <div class="form-reference">
                <div class="form-group">
                    <label for="delivery_postal_code">Code postal</label>
                    <input type="text" name="delivery_postal_code" id="delivery_postal_code" class="form-control">
                </div>
                <div class="form-group">
                    <label for="delivery_city">Ville</label>
                    <input type="text" name="delivery_city" id="delivery_city" class="form-control">
                </div>
            </div>
        `;
    }

    // Affiche le fieldset
    deliveryFieldset.style.display = "block";

    // Cache le bouton une fois cliqué
    addBtn.style.display = "none";
});