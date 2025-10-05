document.addEventListener("DOMContentLoaded", function () {
    const btnItem = document.getElementById('supplier-invoice-item');
    const attributeContainer = document.getElementById('attribute-container');
    let products = [];
    const supplierId = document.getElementById('supplier');

    // 🔹 Récupérer les produits disponibles
    function getProducts(supplierId) {
        fetch(`/business/supplierinvoice/product/${supplierId}/get/`)
            .then(res => res.json())
            .then(data => {
                products = data.products;
            })
            .catch(err => console.error("Erreur lors de la récupération des produits:", err));
    }

    if (supplierId) {
        getProducts(supplierId.value);
        supplierId.addEventListener("change", function () {
            getProducts(supplierId.value);
        });
    }

    // 🔹 Charger les attributs d'un produit
    function getProductAttribute(productId, attributeSelect, purchaseInput, sellingInput, callback) {
        fetch(`/business/supplierinvoice/product/attribute/${productId}/get/`)
            .then(res => res.json())
            .then(data => {
                let optionsHTML = ``;
                optionsHTML += data.attributes
                    .map(attr => `<option value="${attr.id}">${attr.name}</option>`).join('');
                attributeSelect.innerHTML = optionsHTML;

                if (attributeSelect.options.length > 1) {
                    attributeSelect.selectedIndex = 1;
                    loadPrices(productId, attributeSelect.value, purchaseInput, sellingInput);
                }

                if (callback) callback();
            })
            .catch(err => console.error("Erreur lors de la récupération des attributs:", err));
    }

    // 🔹 Charger les prix depuis l’API
    function loadPrices(productId, attributeId, purchaseInput, sellingInput) {
        if (attributeId && productId) {
            fetch(`/business/supplierinvoice/product/price/${productId}/${attributeId}/get/`)
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        purchaseInput.value = data.purchase_price;
                        sellingInput.value = data.selling_price;
                    } else {
                        purchaseInput.value = 0;
                        sellingInput.value = 0;
                        console.error(data.error);
                    }
                })
                .catch(err => console.error(err));
        }
    }

    // 🔹 Recherche dynamique pour produits uniquement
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

    // 🔹 Ajouter une nouvelle ligne produit
    btnItem.addEventListener("click", function (e) {
        e.preventDefault();

        const attributeItem = document.createElement('div');
        attributeItem.classList.add("attribute-item", "d-flex", "gap-3", "mb-2", "align-items-end");

        let optionsHTML = products.map(product => `<option value="${product.id}">${product.name}</option>`).join('');

        attributeItem.innerHTML = `
            <div class="form-group">
                <label>Nom du produit</label>
                <input type="text" class="form-control form-url mb-2 product-search" placeholder="Rechercher un produit...">
                <select name="product[]" class="form-select form-url form-product">
                    ${optionsHTML}
                </select>
            </div>
            <div class="form-group">
                <label>Nom Attribut</label>
                <select name="attribute[]" class="form-select form-url attribute-select">
                </select>
            </div>
            <div class="form-group">
                <label>Prix d’achat</label>
                <input type="number" name="purchase_price[]" class="form-control form-quantity purchase-price" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <label>Prix de vente</label>
                <input type="number" name="selling_price[]" class="form-control form-quantity selling-price" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <label>Quantité</label>
                <input type="number" name="quantity[]" class="form-control form-quantity" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <label>Taxe/TVA</label>
                <input type="number" name="vat[]" class="form-control form-quantity" step="0.01" min="0" value="0" required>
            </div>
            <div class="form-group">
                <i class="fas fa-trash btn-remove"></i>
            </div>
        `;

        const productSelect = attributeItem.querySelector(".form-product");
        const attributeSelect = attributeItem.querySelector(".attribute-select");
        const purchaseInput = attributeItem.querySelector(".purchase-price");
        const sellingInput = attributeItem.querySelector(".selling-price");
        const productSearch = attributeItem.querySelector(".product-search");

        if (productSelect.value) {
            getProductAttribute(productSelect.value, attributeSelect, purchaseInput, sellingInput);
        }

        productSelect.addEventListener("change", function () {
            getProductAttribute(productSelect.value, attributeSelect, purchaseInput, sellingInput);
        });

        attributeSelect.addEventListener("change", function () {
            loadPrices(productSelect.value, this.value, purchaseInput, sellingInput);
        });

        attributeItem.querySelector(".btn-remove").addEventListener("click", function () {
            attributeItem.remove();
        });

        enableSearch(productSearch, productSelect);

        attributeContainer.appendChild(attributeItem);
    });

    // 🔹 Recherche fournisseur
    const searchInput = document.getElementById("supplier-search");
    const supplierSelect = document.getElementById("supplier");
    const allOptions = Array.from(supplierSelect.options);

    searchInput.addEventListener("keyup", function () {
        const filter = this.value.toLowerCase();

        supplierSelect.innerHTML = "";

        if (filter === "") {
            // Si recherche vide, afficher toutes les options
            allOptions.forEach(option => supplierSelect.appendChild(option));
            return;
        }

        const filtered = allOptions.filter(option =>
            option.text.toLowerCase().includes(filter)
        );

        if (filtered.length > 0) {
            filtered.forEach(option => supplierSelect.appendChild(option));

            // Si une seule option correspond, la sélectionner automatiquement
            if (filtered.length === 1) {
                supplierSelect.selectedIndex = 0;
                supplierSelect.dispatchEvent(new Event("change"));
            }
        } else {
            const emptyOption = document.createElement("option");
            emptyOption.text = "Aucun fournisseur trouvé";
            emptyOption.disabled = true;
            emptyOption.selected = true;
            supplierSelect.appendChild(emptyOption);
        }
    });

});
