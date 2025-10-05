document.addEventListener("DOMContentLoaded", function () {
    const category = document.getElementById('category');
    const subcategory = document.getElementById('subcategory');
    const btnAttribute = document.getElementById('add-attribute');
    const attributeContainer = document.getElementById('attribute-container');
    const variation = document.getElementById('variation');
    const productattributes = document.getElementById('productattributes');
    let attributeData = [];
    let attributes = [];

    if (productattributes) {
        attributeData = JSON.parse(productattributes.value || "[]");
    }
    // ✅ Gestion image
    const photoFrame = document.getElementById('photo-frame');
    const fileInput = document.getElementById('file-input');
    if (photoFrame && fileInput) {
        photoFrame.addEventListener('click', () => fileInput.click());

        fileInput.addEventListener('change', (event) => {
            const file = event.target.files[0];
            if (file && file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const img = document.getElementById('selected-image');
                    img.src = e.target.result;
                    img.style.display = 'block';
                };
                reader.readAsDataURL(file);
            } else {
                Swal.fire({
                    icon: 'warning',
                    title: 'Fichier invalide',
                    text: 'Veuillez sélectionner un fichier image.',
                    confirmButtonText: 'OK',
                });
            }
        });
    }

    // ✅ Charger sous-catégories
    function getSubCategoryByCategory(categoryId) {
        const old_subcategory = document.getElementById('old_subcategory');
        fetch(`/business/product/category/subcategory/${categoryId}/get/`)
            .then(res => res.json())
            .then(data => {
                subcategory.innerHTML = '';
                data.subcategories.forEach(subcat => {
                    const option = document.createElement('option');
                    option.value = subcat.id;
                    option.textContent = subcat.name;
                    subcategory.appendChild(option);
                });
                if (old_subcategory) {
                    subcategory.value = old_subcategory.value;
                }
            })
            .catch(err => console.error("Erreur sous-catégories :", err));
    }

    if (category) {
        getSubCategoryByCategory(category.value);
        category.addEventListener("change", () => getSubCategoryByCategory(category.value));
    }

    // ✅ Charger attributs par variation
    function getAttributeByVariation(variationId) {
        fetch(`/business/product/variation/attribute/${variationId}/get/`)
            .then(res => res.json())
            .then(data => {
                attributes = data.attributes || []
                // Quand on a récupéré les attributs → construire l’UI
                if (attributeData.length > 0) {
                    attributeData.forEach(att => addAttributeItem(att));
                }
            })
            .catch(err => console.error("Erreur attributs :", err));
    }

    if (variation) {
        getAttributeByVariation(variation.value);
        variation.addEventListener("change", () => getAttributeByVariation(variation.value));
    }

    // ✅ Fonction pour créer une ligne attribut
    function addAttributeItem(att = {}) {
        const attributeItem = document.createElement('div');
        attributeItem.classList.add("attribute-item", "d-flex", "gap-3", "mb-2", "align-items-end");

        let optionsHTML = attributes.map(attr =>
            `<option value="${attr.id}" ${att.attribute_id == attr.id ? "selected" : ""}>${attr.name}</option>`
        ).join('');

        attributeItem.innerHTML = `
            <div class="form-group">
                <label>Nom Attribut</label>
                <select name="attribute[]" class="form-select">${optionsHTML}</select>
            </div>
            <div class="form-group">
                <label>Code barre</label>
                <input type="text" name="barcode[]" class="form-control" value="${att.barcode || ''}" required>
            </div>
            <div class="form-group">
                <label>Prix d’achat</label>
                <input type="number" name="purchase_price[]" class="form-control form-quantity" step="0.01" min="0" value="${att.purchase_price || ''}" required>
            </div>
            <div class="form-group">
                <label>Prix de vente</label>
                <input type="number" name="selling_price[]" class="form-control form-quantity" step="0.01" min="0" value="${att.selling_price || ''}" required>
            </div>
            <div class="form-group">
                <label>Lien vers le produit</label>
                <input type="text" name="url[]" class="form-control form-url" value="${att.url || ''}">
            </div>
            <div class="form-group">
                <i class="fas fa-trash btn-remove"></i>
            </div>
        `;

        // bouton supprimer
        attributeItem.querySelector(".btn-remove").addEventListener("click", () => {
            attributeItem.remove();
        });

        attributeContainer.appendChild(attributeItem);
    }

    // ✅ Ajouter une nouvelle ligne quand on clique
    if (btnAttribute) {
        btnAttribute.addEventListener("click", function (e) {
            e.preventDefault();
            addAttributeItem();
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
