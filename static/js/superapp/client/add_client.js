document.addEventListener("DOMContentLoaded", function () {
    const formClient = document.getElementById("form-client");
    const radiosClientType = document.querySelectorAll("input[name='client_type']");
    const fieldsClient = document.getElementById("fields-client");

    function addAlwaysAtBottom() {
        let noteFieldset = document.getElementById("internal-note-fieldset");
        let savedNote = "";

        if (noteFieldset) {
            // Sauvegarde le contenu déjà écrit
            savedNote = document.getElementById("internal_client_note").value;
            noteFieldset.remove();
        }

        // Recrée le bloc note avec la valeur conservée
        noteFieldset = document.createElement("fieldset");
        noteFieldset.id = "internal-note-fieldset";
        noteFieldset.innerHTML = `
            <legend class="form-fields">Note interne client</legend>
            <div class="form-group">
                <textarea id="internal_client_note" name="internal_client_note" class="form-control">${savedNote}</textarea>
            </div>
        `;

        // Toujours placer à la fin du form
        formClient.appendChild(noteFieldset);
    }

    function attachExtraFieldsEvents() {
        // Adresse de livraison
        const addDelivery = document.getElementById("add-delivery-address");
        if (addDelivery) {
            addDelivery.addEventListener("click", function () {
                if (!document.getElementById("delivery-address-fieldset")) {
                    const extraFields = `
                    <fieldset id="delivery-address-fieldset">
                        <legend>Adresse de livraison</legend>
                        <div class="form-group">
                            <label for="delivery_contact_name">Nom et prénom à la livreraison</label>
                            <input type="text" name="delivery_contact_name" id="delivery_contact_name" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="delivery_contact_phone">Téléphone à la livraison</label>
                            <input type="text" name="delivery_contact_phone" id="delivery_contact_phone" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="delivery_address">Ligne adresse</label>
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
                    </fieldset>
                `;
                    this.insertAdjacentHTML("beforebegin", extraFields);
                    this.style.display = "none"; // 👈 rend le bouton invisible
                }
            });
        }

        // Bénéficiaire de la facture
        const addBeneficiary = document.getElementById("add-invoice-beneficiary");
        if (addBeneficiary) {
            addBeneficiary.addEventListener("click", function () {
                if (!document.getElementById("invoice-beneficiary-fieldset")) {
                    const extraFields = `
                    <fieldset id="invoice-beneficiary-fieldset">
                        <legend>Personne au profit de la facture</legend>
                        <div class="form-reference">
                            <div class="form-group">
                                <label for="first_name">Prénom</label>
                                <input type="text" name="first_name" id="first_name" class="form-control">
                            </div>
                            <div class="form-group">
                                <label for="last_name">Nom</label>
                                <input type="text" name="last_name" id="last_name" class="form-control">
                            </div>
                        </div>
                    </fieldset>
                `;
                    this.insertAdjacentHTML("beforebegin", extraFields);
                    this.style.display = "none"; // 👈 rend le bouton invisible
                }
            });
        }
    }


    function choicesTypeClient(type) {
        // On vide uniquement les parties dynamiques
        formClient.innerHTML = "";
        fieldsClient.innerHTML = "";

        if (type === "Particulier") {
            formClient.innerHTML = `
                <div class="form-group">
                    <label for="contact_last_name">Nom de contact</label>
                    <input type="text" name="contact_last_name" id="contact_last_name" class="form-control">
                </div>
                <div class="form-group">
                    <label for="contact_first_name">Prénom de contact</label>
                    <input type="text" name="contact_first_name" id="contact_first_name" class="form-control">
                </div>
                <div class="form-group">
                    <label for="email">Adresse e-mail</label>
                    <input type="text" name="email" id="email" class="form-control">
                </div>
                <div class="form-group">
                    <label for="phone_number">Téléphone</label>
                    <input type="text" name="phone_number" id="phone_number" class="form-control">
                </div>
                <p class="add-attribute" id="add-client-info">+ Compléter les informations du client</p>
            `;

            document.getElementById("add-client-info").addEventListener("click", function () {
                this.remove();

                const extraFields = `
                    <div class="form-reference">
                        <div class="form-group">
                            <label for="birth_date">Date de naissance</label>
                            <input type="date" name="birth_date" id="birth_date" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="id_number">N° Pièce d’identité</label>
                            <input type="text" name="id_number" id="id_number" class="form-control">
                        </div>
                    </div>
                    <div class="form-reference">
                        <div class="form-group">
                            <label for="id_document_type">Type de pièce</label>
                            <select name="id_document_type" id="id_document_type" class="form-select">
                                <option value="Pièce d’identité">Pièce d’identité</option>
                                <option value="Passeport">Passeport</option>
                                <option value="Titre de séjour">Titre de séjour</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="id_document_file">Pièce d’identité (image/pdf)</label>
                            <input type="file" name="id_document_file" id="id_document_file" class="form-control" accept=".png, .jpg, .jpeg, .gif, .pdf, image/*">
                        </div>
                    </div>
                `;
                formClient.insertAdjacentHTML("beforeend", extraFields);
                addAlwaysAtBottom();
            });

            fieldsClient.innerHTML = `
                <fieldset>
                    <legend>Adresse principale</legend>
                    <div class="form-group">
                        <label for="address">Adresse principale</label>
                        <input type="text" name="address" id="address" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="address_complement">Complément d’adresse</label>
                        <input type="text" name="address_complement" id="address_complement" class="form-control">
                    </div>
                    <div class="form-reference">
                        <div class="form-group">
                            <label for="postal_code">Code postal</label>
                            <input type="text" name="postal_code" id="postal_code" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="city">Ville</label>
                            <input type="text" name="city" id="city" class="form-control">
                        </div>
                    </div>
                </fieldset>
                <p class="add-attribute" id="add-delivery-address">+ Ajouter une adresse de livraison différente</p>
                <p class="add-attribute" id="add-invoice-beneficiary">+ Ajouter la personne au profit de la facture</p>
            `;

        } else if (type === "Professionnel") {
            formClient.innerHTML = `
                <div class="form-group">
                    <label for="contact_last_name">Nom de contact</label>
                    <input type="text" name="contact_last_name" id="contact_last_name" class="form-control">
                </div>
                <div class="form-group">
                    <label for="contact_first_name">Prénom de contact</label>
                    <input type="text" name="contact_first_name" id="contact_first_name" class="form-control">
                </div>
                <div class="form-group">
                    <label for="email">Adresse e-mail</label>
                    <input type="text" name="email" id="email" class="form-control">
                </div>
                <div class="form-group">
                    <label for="phone_number">Téléphone</label>
                    <input type="text" name="phone_number" id="phone_number" class="form-control">
                </div>
                <p class="add-attribute" id="add-info-company">+ Ajouter les informations de la société / entreprise</p>
            `;

            document.getElementById("add-info-company").addEventListener("click", function () {
                this.remove();
                const extraFields = `
                    <fieldset>
                        <legend>Informations de la société / entreprise</legend>
                        <div class="form-group">
                            <label for="name">Nom ou Raison sociale</label>
                            <input type="text" name="name" id="name" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="rcs_siret">RCS/SIRET</label>
                            <input type="text" name="rcs_siret" id="rcs_siret" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="numero_tva">N° de TVA intercom.</label>
                            <input type="text" name="numero_tva" id="numero_tva" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="site_web">Site web</label>
                            <input type="text" name="site_web" id="site_web" class="form-control">
                        </div>
                    </fieldset>
                `;
                formClient.insertAdjacentHTML("beforeend", extraFields);
                addAlwaysAtBottom();
            });

            fieldsClient.innerHTML = `
                <fieldset>
                    <legend>Adresse principale</legend>
                    <div class="form-group">
                        <label for="address">Adresse principale</label>
                        <input type="text" name="address" id="address" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="address_complement">Complément d’adresse</label>
                        <input type="text" name="address_complement" id="address_complement" class="form-control">
                    </div>
                    <div class="form-reference">
                        <div class="form-group">
                            <label for="postal_code">Code postal</label>
                            <input type="text" name="postal_code" id="postal_code" class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="city">Ville</label>
                            <input type="text" name="city" id="city" class="form-control">
                        </div>
                    </div>
                </fieldset>
                <p class="add-attribute" id="add-delivery-address">+ Ajouter une adresse de livraison différente</p>
                <p class="add-attribute" id="add-invoice-beneficiary">+ Ajouter la personne au profit de la facture</p>
            `;
        }

        // Toujours rebrancher les événements
        attachExtraFieldsEvents();

        // Toujours ajouter la note en bas
        addAlwaysAtBottom();
    }

    // Initialisation au chargement
    const checkedRadio = document.querySelector("input[name='client_type']:checked");
    if (checkedRadio) {
        choicesTypeClient(checkedRadio.value);
    }

    // Changement du type de client
    radiosClientType.forEach(radio => {
        radio.addEventListener("change", function () {
            choicesTypeClient(this.value);
        });
    });
    
});
