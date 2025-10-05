document.addEventListener("DOMContentLoaded", function () {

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
});