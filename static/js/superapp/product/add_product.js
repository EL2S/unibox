document.addEventListener("DOMContentLoaded", function () {
    const category = document.getElementById('category');
    const subcategory = document.getElementById('subcategory');
    const btnAttribute = document.getElementById('add-attribute');
    const attributeContainer = document.getElementById('attribute-container');
    const variation = document.getElementById('variation');

    document.getElementById('photo-frame').addEventListener('click', function() {
        // Ouvre le sélecteur de fichiers lorsqu'on clique sur le cadre
        document.getElementById('file-input').click();
    });

    document.getElementById('file-input').addEventListener('change', function(event) {
        // Si un fichier est sélectionné
        const file = event.target.files[0];
        
        if (file && file.type.startsWith('image/')) {
            // Créer un objet URL pour l'image
            const reader = new FileReader();
            reader.onload = function(e) {
                // Récupérer la balise <img> déjà présente
                const img = document.getElementById('selected-image');
                img.src = e.target.result; // Affecter l'URL de l'image à la balise <img>
                img.style.display = 'block'; // Rendre l'image visible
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
    
    // 🔹 Récupérer sous-catégories par catégorie
    function getSubCategoryByCategory(categoryId) {
        fetch(`/business/product/category/subcategory/${categoryId}/get/`)
            .then(res => res.json())
            .then(data => {
                subcategory.innerHTML = '';
                data.subcategories.forEach((subcat, index) => {
                    const option = document.createElement('option');
                    option.value = subcat.id;
                    option.textContent = subcat.name;
                    subcategory.appendChild(option);
                    if (index === 0) {
                        subcategory.value = subcat.id;
                    }
                });
            })
            .catch(err => console.error("Erreur lors de la récupération des sous-catégories :", err));
    }

    if (category) {
        getSubCategoryByCategory(category.value);
        category.addEventListener("change", () => {
            getSubCategoryByCategory(category.value);
        });
    }

    // 🔹 Récupérer attributs par variation
    let attributes = [];
    function getAttributeByVariation(variationId) {
        fetch(`/business/product/variation/attribute/${variationId}/get/`)
            .then(res => res.json())
            .then(data => {
                attributes = data.attributes; // [{id, name}, ...]
            })
            .catch(err => console.error("Erreur lors de la récupération des variations:", err));
    }

    if (variation) {
        getAttributeByVariation(variation.value);
        variation.addEventListener("change", () => {
            getAttributeByVariation(variation.value);
        });
    }

    // 🔹 Ajouter une nouvelle ligne d'attribut
    btnAttribute.addEventListener("click", function (e) {
        e.preventDefault();

        const attributeItem = document.createElement('div');
        attributeItem.classList.add("attribute-item", "d-flex", "gap-3", "mb-2", "align-items-end");

        // Liste déroulante des attributs
        let optionsHTML = attributes.map(attr => `<option value="${attr.id}">${attr.name}</option>`).join('');

        attributeItem.innerHTML = `
            <div class="form-group">
                <label>Nom Attribut</label>
                <select name="attribute[]" class="form-select attribute-select">
                    ${optionsHTML}
                </select>
            </div>
            <div class="form-group">
                <label>Code barre</label>
                <input type="text" name="barcode[]" class="form-control" required>
            </div>
            <div class="form-group">
                <label>Prix d’achat</label>
                <input type="number" name="purchase_price[]" class="form-control form-quantity" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <label>Prix de vente</label>
                <input type="number" name="selling_price[]" class="form-control form-quantity" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <label>Lien vers le produit</label>
                <input type="text" name="url[]" class="form-control form-url">
            </div>
            <div class="form-group">
                <i class="fas fa-trash btn-remove"></i>
            </div>
        `;

        // 🔹 Supprimer la ligne quand on clique sur la poubelle
        attributeItem.querySelector(".btn-remove").addEventListener("click", function () {
            attributeItem.remove();
        });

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
