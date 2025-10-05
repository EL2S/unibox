document.addEventListener("DOMContentLoaded", function () {
    const btnItem = document.getElementById('supplier-invoice-item');
    const attributeContainer = document.getElementById('attribute-container');
    let products = [];
    const invoiceItems = document.getElementById('invoice-items');
    let itemsData = [];
    const supplierId = document.getElementById('supplier');

    if (invoiceItems) {
        itemsData = JSON.parse(invoiceItems.value || "[]");
    }

    function getProducts(supplierId, callback) {
        fetch(`/business/supplierinvoice/product/${supplierId}/get/`)
            .then(res => res.json())
            .then(data => {
                products = data.products;
                if (callback) callback();
            })
            .catch(err => console.error("Erreur lors de la récupération des produits:", err));
    }

    function getProductAttribute(productId, attributeSelect, selectedAttributeId = null, callback = null) {
        fetch(`/business/supplierinvoice/product/attribute/${productId}/get/`)
            .then(res => res.json())
            .then(data => {
                let optionsHTML = data.attributes
                    .map(attr => `<option value="${attr.id}" ${selectedAttributeId == attr.id ? "selected" : ""}>${attr.name}</option>`)
                    .join('');
                attributeSelect.innerHTML = optionsHTML;

                if (callback) callback();
            })
            .catch(err => console.error("Erreur lors de la récupération des attributs:", err));
    }

    function enableProductSearch(input, select) {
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
                // ✅ Sélection automatique si un seul résultat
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

    function createItemRow(item = null) {
        const attributeItem = document.createElement('div');
        attributeItem.classList.add("attribute-item", "d-flex", "gap-3", "mb-2", "align-items-end");

        let optionsHTML = products.map(product =>
            `<option value="${product.id}" ${item && item.product == product.id ? "selected" : ""}>${product.name}</option>`
        ).join('');

        attributeItem.innerHTML = `
            <div class="form-group">
                <label>Nom du produit</label>
                <input type="text" class="form-control form-url mb-2 product-search" placeholder="Rechercher un produit...">
                <select name="product[]" class="form-select form-product form-url">
                    ${optionsHTML}
                </select>
            </div>
            <div class="form-group">
                <label>Nom Attribut</label>
                <select name="attribute[]" class="form-select form-attribute form-url">
                </select>
            </div>
            <div class="form-group">
                <label>Prix d’achat</label>
                <input type="number" name="purchase_price[]" class="form-control form-quantity" step="0.01" min="0" value="${item ? item.purchase_price : ''}" required>
            </div>
            <div class="form-group">
                <label>Prix de vente</label>
                <input type="number" name="selling_price[]" class="form-control form-quantity" step="0.01" min="0" value="${item ? item.selling_price : ''}" required>
            </div>
            <div class="form-group">
                <label>Quantité</label>
                <input type="number" name="quantity[]" class="form-control form-quantity" step="0.01" min="0" value="${item ? item.quantity : ''}" required>
            </div>
            <div class="form-group">
                <label>Taxe/TVA</label>
                <input type="number" name="vat[]" class="form-control form-quantity" step="0.01" min="0" value="${item ? item.vat : 0}" required>
            </div>
            <div class="form-group">
                <i class="fas fa-trash btn-remove"></i>
            </div>
        `;

        const productSelect = attributeItem.querySelector(".form-product");
        const attributeSelect = attributeItem.querySelector(".form-attribute");
        const productSearch = attributeItem.querySelector(".product-search");

        // Charger attributs si un produit est sélectionné
        if (productSelect.value) {
            getProductAttribute(productSelect.value, attributeSelect, item ? item.attribute : null);
        }

        productSelect.addEventListener("change", function () {
            getProductAttribute(productSelect.value, attributeSelect);
        });

        attributeItem.querySelector(".btn-remove").addEventListener("click", function () {
            attributeItem.remove();
        });

        // Recherche seulement sur produit
        enableProductSearch(productSearch, productSelect);

        attributeContainer.appendChild(attributeItem);
    }

    btnItem.addEventListener("click", function (e) {
        e.preventDefault();
        createItemRow();
    });

    if (supplierId) {
        getProducts(supplierId.value, () => {
            if (itemsData.length > 0) {
                itemsData.forEach(item => createItemRow(item));
            }
        });

        supplierId.addEventListener("change", function () {
            getProducts(supplierId.value, () => {
                attributeContainer.innerHTML = "";
                if (itemsData.length > 0) {
                    itemsData.forEach(item => createItemRow(item));
                }
            });
        });
    }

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
