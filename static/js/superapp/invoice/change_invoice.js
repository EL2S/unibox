document.addEventListener("DOMContentLoaded", function () {
    const btnItem = document.getElementById('supplier-invoice-item');
    const attributeContainer = document.getElementById('attribute-container');
    const totalAmountInput = document.getElementById('amount'); // ✅ champ total
    let items = [];
    const clientId = document.getElementById('client_id');
    // Récupération des items existants
    const invoiceItems = document.getElementById('invoice-items');
    let itemsData = [];
    if (invoiceItems) {
        itemsData = JSON.parse(invoiceItems.value || "[]");
    }
    let cash_amount = 0;
    let card_amount = 0;
    let number_of_installment = 0;
    let remaining_amount = 0;
    const invoiceRemainingAmount = document.getElementById('invoice-remaining_amount');
    const invoiceCashAmount = document.getElementById('invoice-cash_amount');
    const invoiceCardAmount = document.getElementById('invoice-card_amount');
    const invoiceNumberOfInstallment = document.getElementById('invoice-number_of_installment');
    if (invoiceNumberOfInstallment) {
        number_of_installment =  invoiceNumberOfInstallment.value || 0;
    }
    if (invoiceCashAmount) {
        cash_amount =  invoiceCashAmount.value || 0;
    }
    if (invoiceCardAmount) {
        card_amount =  invoiceCardAmount.value || 0;
    }
    if (invoiceRemainingAmount) {
        remaining_amount =  invoiceRemainingAmount.value || 0;
    }
    const paymentType = document.getElementById('payment_type');
    const cashType = document.getElementById('cash_type');
    const paymentDetails = document.querySelector('.payment-details');
    const itemPayment = document.querySelector('.item-payment');

    function renderPaymentFields() {
        const type = paymentType.value;
        const mode = cashType.value;
        itemPayment.innerHTML = ""; // Reset contenu

        // Si aucun choix : cacher
        if (!type || !mode) {
            paymentDetails.style.display = "none";
            return;
        }
        paymentDetails.style.display = "flex";

        // ------------------------
        // Paiement comptant
        // ------------------------
        if (type === "Paiement comptant") {
            if (mode === "Espèce") {
                itemPayment.innerHTML = `
                    <div class="form-group">
                        <label for="cash_amount">Montant en espèce</label>
                        <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required value="${cash_amount}">
                    </div>
                `;
            } else if (mode === "Carte bancaire") {
                itemPayment.innerHTML = `
                    <div class="form-group">
                        <label for="card_amount">Montant par carte bancaire</label>
                        <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required value="${card_amount}">
                    </div>
                `;
            } else if (mode === "Espèce & CB") {
                itemPayment.innerHTML = `
                    <div class="form-installments">
                        <div class="form-group">
                            <label for="cash_amount">Montant en espèce</label>
                            <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required value="${cash_amount}">
                        </div>
                        <div class="form-group">
                            <label for="card_amount">Montant par carte bancaire</label>
                            <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required value="${card_amount}">
                        </div>
                    </div>
                `;
            } else if (mode === "Autre paiement") {
                itemPayment.innerHTML = `<p>⚠ Mode de paiement en réflexion...</p>`;
            }
        }

        // ------------------------
        // Abonnement
        // ------------------------
        else if (type === "Abonnement") {
            let extraFields = '';

            if (mode === "Espèce") {
                extraFields = `
                    <div class="form-group">
                        <label for="cash_amount">Montant en espèce</label>
                        <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required value="${cash_amount}">
                    </div>`;
            }
            else if (mode === "Carte bancaire") {
                extraFields = `
                    <div class="form-group">
                        <label for="card_amount">Montant par carte bancaire</label>
                        <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required value="${card_amount}">
                    </div>`;
            }
            else if (mode === "Espèce & CB") {
                extraFields = `
                    <div class="form-installments">
                    <div class="form-group">
                        <label for="cash_amount">Montant en espèce</label>
                        <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required value="${cash_amount}">
                    </div>
                    <div class="form-group">
                        <label for="card_amount">Montant par carte bancaire</label>
                        <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required value="${card_amount}">
                    </div></div>`;
            }
            else if (mode === "Autre paiement") {
                itemPayment.innerHTML = `<p>⚠ Mode de paiement en réflexion...</p>`;
                return;
            }

            itemPayment.innerHTML = `
                <div class="form-installments">
                    <div class="form-group">
                        <label for="number_of_installment">Nombre d’échéances</label>
                        <input type="number" name="number_of_installment" id="number_of_installment"  class="form-control" min="2" value="${number_of_installment}" required>
                    </div>
                    ${extraFields}
                </div>
                <div class="form-invoce" id="installments-container"></div>
            `;

            const numberInput = itemPayment.querySelector('#number_of_installment');
            const container = itemPayment.querySelector('#installments-container');
            const startDateInput = document.getElementById("date");
            function generateInstallments(count) {
                container.innerHTML = '';
                const startDate = new Date(startDateInput.value);
                for (let i = 1; i <= count; i++) {
                    let installmentDate = "";
                    if (!isNaN(startDate)) {
                        let d = new Date(startDate);
                        d.setMonth(d.getMonth() + i - 1); // ajouter i mois
                        installmentDate = d.toISOString().split("T")[0]; // format YYYY-MM-DD
                    }
                    container.innerHTML += `
                        <div class="form-installments">
                            <div class="form-group">
                                <label>Date échéance</label>
                                <input type="date" name="installment_date[]" class="form-control" value="${installmentDate}" readonly>
                            </div>
                            <div class="form-group">
                                <label>Méthode de calcul</label>
                                <select name="calculation_method[]" class="form-select calculation-method">
                                    <option value="Forfaitaire">Forfaitaire</option>
                                    <option value="Pourcentage">Pourcentage</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Montant échéance</label>
                                <input type="text" name="installment_amount[]" class="form-control" readonly>
                            </div>
                        </div>
                    `;
                }

                const methodSelects = container.querySelectorAll('.calculation-method');
                methodSelects.forEach(select => {
                    select.addEventListener('change', function () {
                        const value = this.value;
                        methodSelects.forEach(s => s.value = value);
                        updateInstallments();
                    });
                });

                updateInstallments();
            }

            startDateInput.addEventListener('input', function () {
                if (container) {
                    generateInstallments(parseInt(numberInput.value));
                }
            });

            function updateInstallments() {
                const totalAmount = parseFloat(totalAmountInput.value) || 0;
                const count = parseInt(numberInput.value) || 1;
                const perInstallment = totalAmount / count;
                const percentage = (100 / count).toFixed(2);

                const method = container.querySelector('.calculation-method')?.value || "Forfaitaire";
                const amountInputs = container.querySelectorAll('input[name="installment_amount[]"]');

                amountInputs.forEach(input => {
                    if (method === "Forfaitaire") {
                        input.value = `${perInstallment.toFixed(2)}€ (${percentage}%)`;
                    } else {
                        input.value = `${percentage}% (${perInstallment.toFixed(2)}€)`;
                    }
                });
            }

            numberInput.addEventListener('input', function () {
                let count = parseInt(this.value);
                if (count < 2) count = 2;
                generateInstallments(count);
            });

            totalAmountInput.addEventListener('input', updateInstallments);

            generateInstallments(parseInt(numberInput.value));
        }

        // ------------------------
        // Échéance
        // ------------------------
        else if (type === "Échéance") {
            let fields = '';
            if (mode === "Espèce") {
                fields = `<div class="form-group">
                            <label for="cash_amount">Montant en espèce</label>
                            <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required value="${cash_amount}">
                          </div>`;
            } else if (mode === "Carte bancaire") {
                fields = `<div class="form-group">
                            <label for="card_amount">Montant par carte bancaire</label>
                            <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required value="${card_amount}">
                          </div>`;
            } else if (mode === "Espèce & CB") {
                fields = `<div class="form-group">
                            <label for="cash_amount">Montant en espèce</label>
                            <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required value="${cash_amount}">
                          </div>
                          <div class="form-group">
                            <label for="card_amount">Montant par carte bancaire</label>
                            <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required value="${card_amount}">
                          </div>`;
            }

            itemPayment.innerHTML = `
                <div class="form-installments">
                    ${fields}
                    <div class="form-group">
                        <label for="remaining_amount">Montant restant</label>
                        <input type="text" name="remaining_amount" id="remaining_amount" class="form-control" readonly value="${remaining_amount}">
                    </div>
                </div>
            `;

            const cashInput = document.getElementById("cash_amount");
            const cardInput = document.getElementById("card_amount");
            const remainingInput = document.getElementById("remaining_amount");

            function updateRemaining() {
                const total = parseFloat(totalAmountInput.value) || 0;
                const cash = parseFloat(cashInput?.value) || 0;
                const card = parseFloat(cardInput?.value) || 0;
                const remaining = total - (cash + card);
                remainingInput.value = `${remaining.toFixed(2)}`;
            }

            cashInput?.addEventListener('input', updateRemaining);
            cardInput?.addEventListener('input', updateRemaining);
            totalAmountInput.addEventListener('input', updateRemaining);
        }

    }

    renderPaymentFields();
    paymentType.addEventListener("change", renderPaymentFields);
    cashType.addEventListener("change", renderPaymentFields);

    // -------------------
    // Gestion des produits
    // -------------------
    function getItems() {
        fetch(`/business/quote/product/service/all/`)
            .then(res => res.json())
            .then(data => {
                items = data.items;
                if (itemsData.length > 0) {
                    itemsData.forEach(data => addItemRow(data));
                }
            })
            .catch(err => console.error("Erreur lors de la récupération des produits et services:", err));
    }

    getItems();

    function getProductAttribute(itemId, attributeSelect, sellingPriceInput, quantityInput, amountInput,item_type) {
        fetch(`/business/quote/product/service/${itemId}/${item_type}/attribute/`)
            .then(res => res.json())
            .then(data => {
                let optionsHTML = data.attributes.map(attr => `<option value="${attr.id}">${attr.name}</option>`).join('');
                attributeSelect.innerHTML = optionsHTML;

                if (attributeSelect.value) {
                    getSellingPrice(itemId, attributeSelect.value, sellingPriceInput, quantityInput, amountInput,item_type);
                }
            })
            .catch(err => console.error("Erreur lors de la récupération des attributs:", err));
    }

    function getSellingPrice(itemId, attributeId, sellingPriceInput, quantityInput, amountInput,item_type) {
        fetch(`/business/quote/product/service/attribute/${itemId}/${attributeId}/${item_type}/selling_price/`)
            .then(res => res.json())
            .then(data => {
                if (data.success && data.selling_price !== null) {
                    sellingPriceInput.value = data.selling_price;
                } else {
                    sellingPriceInput.value = "";
                }
                const price = parseFloat(sellingPriceInput.value || 0);
                const qty = parseFloat(quantityInput.value);
                amountInput.value = (price * qty).toFixed(2);
                updateTotal();
            })
            .catch(err => console.error("Erreur lors de la récupération du prix:", err));
    }

    function verifyQuantity(itemId, attributeId, quantityInput, amountInput, sellingPriceInput,item_type) {
        const quantity = quantityInput.value;

        if (!quantity || quantity <= 0) {
            amountInput.value = "";
            updateTotal();
            return;
        }

        fetch(`/business/quote/product/service/attribute/${itemId}/${attributeId}/${quantity}/${item_type}/quantity/`)
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    const price = parseFloat(sellingPriceInput.value || 0);
                    const qty = parseFloat(quantity);
                    amountInput.value = (price * qty).toFixed(2);
                    updateTotal(); // ✅ recalcul du total
                } else {
                    Swal.fire({
                        title: "Erreur",
                        text: data.error || "Quantité invalide",
                        icon: "error",
                        confirmButtonText: "OK",
                        customClass: {
                            confirmButton: "custom-confirm"
                        }
                    }).then(() => {
                        quantityInput.value = "";
                        amountInput.value = "";
                        updateTotal(); // ✅ recalcul du total
                        quantityInput.focus();
                    });
                }
            })
            .catch(err => {
                console.error("Erreur lors de la vérification de la quantité:", err);
            });
    }

    // ✅ Fonction pour mettre à jour le total
    function updateTotal() {
        let total = 0;
        document.querySelectorAll(".amount").forEach(input => {
            total += parseFloat(input.value) || 0;
        });
        totalAmountInput.value = total.toFixed(2);
    }

    function enableSearch(input, select) {
        const allOptions = Array.from(select.options);

        input.addEventListener("keyup", function () {
            const filter = this.value.toLowerCase();

            if (filter === "") {
                select.innerHTML = "";
                allOptions.forEach(option => select.appendChild(option));
                return;
            }

            select.innerHTML = "";
            const filtered = allOptions.filter(option =>
                option.text.toLowerCase().includes(filter)
            );

            if (filtered.length > 0) {
                filtered.forEach(option => select.appendChild(option));
                if (filtered.length === 1) {
                    select.selectedIndex = 0;
                    select.dispatchEvent(new Event("change"));
                }
            } else {
                const emptyOption = document.createElement("option");
                emptyOption.text = "Aucun résultat trouvé";
                emptyOption.disabled = true;
                emptyOption.selected = true;
                select.appendChild(emptyOption);
            }
        });
    }

    // ✅ Fonction pour ajouter une ligne
    function addItemRow(itemData = null) {
        const attributeItem = document.createElement('div');
        attributeItem.classList.add("attribute-item", "d-flex", "gap-3", "mb-2", "align-items-end");

        let optionsHTML = items.map(item => `
            <option value="${item.id}" data-type="${item.item_type}"
                ${itemData && item.id == itemData.id && item.item_type == itemData.item_type ? "selected" : ""}>
                ${item.name}
            </option>
        `).join('');

        let typesHTML = `<input type="hidden" name="item_type[]" value="${itemData ? itemData.item_type : ""}">`;

        attributeItem.innerHTML = `
            <div class="form-group">
                <label>Nom du produit/service</label>
                <input type="text" class="form-control form-url mb-2 product-search" placeholder="Rechercher un produit ou service...">
                <select name="item[]" class="form-select form-item form-url">
                    ${optionsHTML}
                </select>
                ${typesHTML}
            </div>
            <div class="form-group">
                <label>Nom Attribut</label>
                <select name="attribute[]" class="form-select form-attribute form-url"></select>
            </div>
            <div class="form-group">
                <label>Quantité</label>
                <input type="number" name="quantity[]" class="form-control form-quantity" step="0.01" min="0"
                    value="${itemData ? itemData.quantity : ""}" required>
            </div>
            <div class="form-group">
                <label>Prix de vente</label>
                <input type="number" name="selling_price[]" class="form-control form-selling-price" step="0.01" min="0"
                    value="${itemData ? itemData.selling_price : ""}" readonly>
            </div>
            <div class="form-group">
                <label>Montant</label>
                <input type="number" class="form-control amount" step="0.01" min="0"
                    value="${itemData ? (itemData.selling_price * itemData.quantity).toFixed(2) : ""}" readonly>
            </div>
            <div class="form-group">
                <i class="fas fa-trash btn-remove"></i>
            </div>
        `;

        const productSelect = attributeItem.querySelector(".form-item");
        const attributeSelect = attributeItem.querySelector(".form-attribute");
        const sellingPriceInput = attributeItem.querySelector(".form-selling-price");
        const quantityInput = attributeItem.querySelector("input[name='quantity[]']");
        const amountInput = attributeItem.querySelector(".amount");
        const typeInput = attributeItem.querySelector("input[name='item_type[]']");
        const productSearch = attributeItem.querySelector(".product-search");
        // Charger attributs + prix
        if (productSelect.value) {
            const item_type = productSelect.options[productSelect.selectedIndex].dataset.type;
            typeInput.value = item_type;
            getProductAttribute(productSelect.value, attributeSelect, sellingPriceInput, quantityInput, amountInput, item_type);

            // ✅ Si itemData a un attribut_id, on le sélectionne après le chargement
            if (itemData && itemData.attribute_id) {
                setTimeout(() => {
                    attributeSelect.value = itemData.attribute_id;
                    getSellingPrice(productSelect.value, attributeSelect.value, sellingPriceInput, quantityInput, amountInput, item_type);
                }, 50);
            }
        }

        // Changement produit
        productSelect.addEventListener("change", function () {
            const item_type = this.options[this.selectedIndex].dataset.type;
            getProductAttribute(this.value, attributeSelect, sellingPriceInput, quantityInput, amountInput, item_type);
            typeInput.value = item_type;
        });

        // Changement attribut
        attributeSelect.addEventListener("change", function () {
            if (productSelect.value && attributeSelect.value) {
                const item_type = productSelect.options[productSelect.selectedIndex].dataset.type;
                getSellingPrice(productSelect.value, attributeSelect.value, sellingPriceInput, quantityInput, amountInput, item_type);
                typeInput.value = item_type;
            }
        });

        // Vérification quantité
        quantityInput.addEventListener("input", function () {
            if (productSelect.value && attributeSelect.value) {
                const item_type = productSelect.options[productSelect.selectedIndex].dataset.type;
                verifyQuantity(productSelect.value, attributeSelect.value, quantityInput, amountInput, sellingPriceInput, item_type);
                typeInput.value = item_type;
            }
        });

        // Suppression
        attributeItem.querySelector(".btn-remove").addEventListener("click", function () {
            attributeItem.remove();
            updateTotal();
        });

        enableSearch(productSearch, productSelect);

        attributeContainer.appendChild(attributeItem);
    }

    // ✅ Quand on clique sur "Ajouter"
    btnItem.addEventListener("click", function (e) {
        e.preventDefault();
        addItemRow();
    });

    const searchInput = document.getElementById("client-search");
    const clientSelect = document.getElementById("client");
    let clientData = [];

    // 🔹 Charger les clients
    function getClients(clientSelectId = null) {
        fetch(`/business/quote/client/all/`)
            .then(res => res.json())
            .then(data => {
                clientData = data.clients || [];
                renderClientOptions(clientData, clientSelectId);
            })
            .catch(err => console.error("Erreur lors de la récupération des clients:", err));
    }

    // 🔹 Afficher les options dans le <select>
    function renderClientOptions(clients, selectedId = null) {
        clientSelect.innerHTML = "";

        if (clients.length === 0) {
            const emptyOption = document.createElement("option");
            emptyOption.textContent = "Aucun client trouvé";
            emptyOption.disabled = true;
            emptyOption.selected = true;
            clientSelect.appendChild(emptyOption);
            return;
        }

        clients.forEach(client => {
            const option = document.createElement("option");
            option.textContent = `${client.contact_first_name} ${client.contact_last_name}`;
            option.value = client.id;
            if (selectedId && selectedId == client.id) {
                option.selected = true;
            }
            clientSelect.appendChild(option);
        });
    }

    // 🔹 Recherche dynamique
    searchInput.addEventListener("keyup", function () {
        const filter = this.value.toLowerCase();

        const filtered = clientData.filter(client =>
            `${client.contact_first_name} ${client.contact_last_name}`.toLowerCase().includes(filter)
        );

        renderClientOptions(filtered);

        // Sélection automatique si un seul résultat
        if (filtered.length === 1) {
            clientSelect.value = filtered[0].id;
        }
    });

    // Initialisation
    getClients(clientId);

    const btnAddClient = document.getElementById("add-client");
    if(btnAddClient){
        btnAddClient.addEventListener("click", function (e) {
            e.preventDefault();
            Swal.fire({
                html: `
                    <div class="add-category">
                        <div class="page-title">
                            <div class="title-page">Nouveau Client</div>
                        </div>
                        <div class="form-container">
                            <div class="form-fields">
                                <fieldset >
                                    <div class="form-group">
                                        <label class="square-radio">
                                            <input type="radio" name="client_type" value="Particulier" checked>
                                            <span>Particulier</span>
                                        </label>

                                        <label class="square-radio">
                                            <input type="radio" name="client_type" value="Professionnel">
                                            <span>Professionnel</span>
                                        </label>
                                    </div>
                                    <div id="form-client">

                                    </div>
                                </fieldset>
                                
                            </div>
                            <div class="form-fields">
                                <div id="fields-client">
                                
                                </div>
                            </div>
                        </div>
                    </div>
                `,
                focusConfirm: false,
                showCancelButton: true,
                confirmButtonText: "Enregistrer",
                cancelButtonText: "Annuler",
                reverseButtons: true,
                customClass: { popup: 'swal-large',confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', actions: 'swal-actions-right' },
                didOpen: () => {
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
                },
                preConfirm: () => {
                    const client_type = document.querySelector("input[name='client_type']:checked")?.value || "";

                    return {
                        client_type: client_type,
                        contact_last_name: document.getElementById("contact_last_name")?.value.trim() || "",
                        contact_first_name: document.getElementById("contact_first_name")?.value.trim() || "",
                        phone_number: document.getElementById("phone_number")?.value.trim() || "",
                        email: document.getElementById("email")?.value.trim() || "",
                        internal_note: document.getElementById("internal_client_note")?.value.trim() || "",

                        // Adresse de facturation
                        address: document.getElementById("address")?.value.trim() || "",
                        address_complement: document.getElementById("address_complement")?.value.trim() || "",
                        postal_code: document.getElementById("postal_code")?.value.trim() || "",
                        city: document.getElementById("city")?.value.trim() || "",

                        // Adresse de livraison (optionnelle)
                        delivery_address: document.getElementById("delivery_address")?.value.trim() || "",
                        delivery_address_complement: document.getElementById("delivery_address_complement")?.value.trim() || "",
                        delivery_postal_code: document.getElementById("delivery_postal_code")?.value.trim() || "",
                        delivery_city: document.getElementById("delivery_city")?.value.trim() || "",
                        delivery_contact_name: document.getElementById("delivery_contact_name")?.value.trim() || "",
                        delivery_contact_phone: document.getElementById("delivery_contact_phone")?.value.trim() || "",

                        // Personne au profit de la facture
                        last_name: document.getElementById("last_name")?.value.trim() || "",
                        first_name: document.getElementById("first_name")?.value.trim() || "",

                        // Si particulier
                        birth_date: document.getElementById("birth_date")?.value.trim() || "",
                        id_number: document.getElementById("id_number")?.value.trim() || "",
                        id_document_type: document.getElementById("id_document_type")?.value.trim() || "",
                        // ⚠️ Pour le fichier, on ne peut pas l'envoyer en JSON
                        // Il faudra passer en FormData si tu veux l’uploader
                        // mais on garde une valeur textuelle si besoin
                        id_document_file: document.getElementById("id_document_file")?.value || "",

                        // Si professionnel
                        name: document.getElementById("name")?.value.trim() || "",
                        rcs_siret: document.getElementById("rcs_siret")?.value.trim() || "",
                        numero_tva: document.getElementById("numero_tva")?.value.trim() || "",
                        site_web: document.getElementById("site_web")?.value.trim() || "",
                    };
                }
            }).then(result => {
                if (result.isConfirmed) {
                    const formData = new FormData();

                    // Ajoute tous les champs texte
                    Object.entries(result.value).forEach(([key, val]) => {
                        if (val) formData.append(key, val);
                    });

                    // Ajoute le fichier si présent
                    const fileInput = document.getElementById("id_document_file");
                    if (fileInput && fileInput.files.length > 0) {
                        formData.append("id_document_file", fileInput.files[0]);
                    }

                    fetch("/business/quote/client/add/", {
                        method: "POST",
                        headers: { "X-CSRFToken": getCookie("csrftoken") }, // pas de Content-Type ici !
                        body: formData
                    })
                    .then(res => res.json())
                    .then(r => r.success ? getClients(r.client_id) : Swal.fire("Erreur", r.error || "Un problème est survenu", "error"))
                    .catch(() => Swal.fire("Erreur", "Impossible de contacter le serveur", "error"));
                }
            });
        });
    }
    function getCookie(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    }
});
