from decimal import Decimal
from django.http import JsonResponse
from django.shortcuts import render,redirect, get_object_or_404
from django.contrib.auth import authenticate,login, logout
from django.contrib.auth.decorators import login_required, permission_required
from django.utils import timezone
from django.contrib.auth.models import User, Group, Permission
import random
from django.contrib.contenttypes.models import ContentType
from django.db.models import Q
from django.views.decorators.csrf import csrf_exempt
import json
import os
from django.conf import settings
import uuid
from superapp.models import Address, Attribute, CashPayment, Category, Client, ClientProfessionnel, Company, CustomerService, CustomerServiceAttribute, Discount, Due, IndividualClient, Invoice, InvoiceItem, InvoicePerson, Payment, Product, ProductAttribute, Quote, QuoteItem, Stock, StockItem, SubCategory, Subscription, Supplier, SupplierAddress, SupplierInvoice, SupplierInvoiceItem, UserProfile, Variation
from django.core.files.storage import default_storage
from django.core.serializers.json import DjangoJSONEncoder
from django.utils import timezone
import locale
# Définit la locale française
locale.setlocale(locale.LC_TIME, "fr_FR.UTF-8")  
from django.db.models import Max
from datetime import datetime, timedelta
import re
from django.db.models import F, Sum, DecimalField


@csrf_exempt
def search_modules(request, module_id):
    module_to_view = {
        'salespos': 'view_salespos',
        'business': 'view_client',
        'settings': 'view_user'
    }

    view_name = module_to_view.get(module_id)
    if module_id == 'salespos':
        first_category = Category.objects.order_by('name').first()
        if first_category:
            return redirect(view_name, category_id=first_category.id)
    return redirect(view_name)

@login_required
def user_logout(request):
    logout(request)
    return redirect('login')

def user_login(request):
    context = {}
    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')
        user = authenticate(request, username=username, password=password)
        if user is not None:
            user.last_login = timezone.now()
            user.save()
            login(request, user)
            if user.is_superuser:
                return redirect('view_user')
            else:
                user_permission_ids = user.user_permissions.values_list('id', flat=True)
                permissions = Permission.objects.filter(id__in=user_permission_ids, codename__startswith='view')
                group_permissions = Permission.objects.filter(group__user=user,codename__startswith='view').distinct()
                if permissions.exists():
                    perm = random.choice(permissions)
                    return redirect(perm.codename)
                elif group_permissions.exists():
                        perm = random.choice(group_permissions)
                        return redirect(perm.codename)
                else:
                    context['error_message'] = 'Aucune permission de vue trouvée.'
                    return render(request, 'login.html', context)
        else:
            context['error_message'] = 'Nom d\'utilisateur ou mot de passe incorrect'
            return render(request, 'login.html', context)
    return render(request, 'login.html',context)

@permission_required('auth.view_user', raise_exception=True)
def view_user(request):
    users = User.objects.all()
    users = users.order_by('-id')
    users_data = []
    for user in users:
        userprofile = UserProfile.objects.filter(user=user).first()
        users_data.append({
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'last_login': user.last_login,
            'role': userprofile.role if userprofile else '-'
        })
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'users':users_data
    }
    return render(request, 'user/view_user.html', context)

@permission_required('auth.add_user', raise_exception=True)
def add_user(request):
    context = {}
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    superapp_and_auth_content_types = ContentType.objects.filter(
        Q(app_label='superapp') | Q(app_label='auth', model='user')
    ).exclude(model__in=['userprofile', 'alertstock', 'companysettings', 'attribute', 'variation', 'subcategory'])

    permissions = Permission.objects.filter(content_type__in=superapp_and_auth_content_types).exclude(
        Q(content_type__app_label='superapp', content_type__model='salespos', codename__in=['add_salespos', 'change_salespos', 'delete_salespos'])
    )

    context.update({
        'first_name': first_name,
        'last_name': last_name,
        'permissions': permissions,
    })

    if request.method == 'POST':
        username = request.POST['username']
        first_name = request.POST['first_name']
        last_name = request.POST['last_name']
        email = request.POST['email']
        is_active = request.POST.get('is_active', False) == 'on'
        is_superuser = request.POST.get('is_superuser', False) == 'on'
        password = request.POST['password']
        confirm_password = request.POST['confirm_password']
        role = request.POST['role']

        if User.objects.filter(username=username).exists():
            context['error_message'] = 'Le nom d\'utilisateur existe déjà.'
            return render(request, 'user/add_user.html', context)
        
        if User.objects.filter(email=email).exists():
            context['error_message'] = 'L\'adresse e-mail existe déjà.'
            return render(request, 'user/add_user.html', context)

        if password != confirm_password:
            context['error_message'] = 'Les mots de passe ne correspondent pas.'
            return render(request, 'user/add_user.html', context)
        
        add_user = User.objects.create_user(username=username, password=password)
        add_user.is_staff = True
        add_user.is_active = is_active
        add_user.is_staff = is_superuser
        add_user.first_name = first_name
        add_user.last_name = last_name
        add_user.email = email
        add_user.save()
        aut_rem_options = request.POST.getlist('aut_rem')
        for permission_id in aut_rem_options:
            permission = Permission.objects.get(id=permission_id)
            add_user.user_permissions.add(permission)
        
        UserProfile.objects.create(user=add_user,role=role)
        return redirect('view_user')

    return render(request, 'user/add_user.html', context)

@permission_required('auth.change_user', raise_exception=True)
def change_user(request, user_id):
    old_user = get_object_or_404(User, id=user_id)
    userprofile = UserProfile.objects.filter(user=old_user).first()
    superapp_and_auth_content_types = ContentType.objects.filter(
        Q(app_label='superapp') | Q(app_label='auth', model='user')
    ).exclude(model__in=['userprofile', 'alertstock', 'companysettings', 'attribute', 'variation', 'subcategory'])

    user_permissions = old_user.user_permissions.filter(content_type__in=superapp_and_auth_content_types).exclude(
        Q(content_type__app_label='superapp', content_type__model='salespos', codename__in=['add_salespos', 'change_salespos', 'delete_salespos'])
    )

    unassigned_permissions = Permission.objects.filter(content_type__in=superapp_and_auth_content_types).exclude(
    id__in=user_permissions.values_list('id', flat=True)
    )
    all_groups = Group.objects.all()
    user_groups = old_user.groups.all()
    unassigned_groups = all_groups.exclude(id__in=user_groups.values_list('id', flat=True))
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'user_permissions': user_permissions,
        'groups': unassigned_groups,
        'user_groups': user_groups,
        'permissions': unassigned_permissions,
        'user_change': old_user,
        'userprofile':userprofile if userprofile else ''
    }
    if request.method == 'POST':
        username = request.POST['username']
        first_name = request.POST['first_name']
        last_name = request.POST['last_name']
        email = request.POST['email']
        is_active = request.POST.get('is_active', False) == 'on'
        is_superuser = request.POST.get('is_superuser', False) == 'on'
        role = request.POST['role']
        if old_user.username != username:
            if User.objects.filter(username=username).exists():
                context['error_message'] = 'Le nom d\'utilisateur existe déjà.'
                return render(request, 'user/change_user.html', context)
        
        if old_user.email != email:
            if User.objects.filter(email=email).exists():
                context['error_message'] = 'L\'adresse e-mail existe déjà.'
                return render(request, 'user/change_user.html', context)
            
        old_user.username = username
        old_user.first_name = first_name
        old_user.last_name = last_name
        old_user.email = email
        old_user.is_active = is_active
        old_user.is_superuser = is_superuser
        old_user.save()
        aut_rem_options = request.POST.getlist('aut_rem')
        for permission_id in aut_rem_options:
            permission = Permission.objects.get(id=permission_id)
            if permission in unassigned_permissions:
                old_user.user_permissions.add(permission)
        for permission in user_permissions:
            if str(permission.id) not in aut_rem_options:
                old_user.user_permissions.remove(permission)
        group_rem_options = request.POST.getlist('group_rem')
        for group_id in group_rem_options:
            group = Group.objects.get(id=group_id)
            if group in unassigned_groups:
                old_user.groups.add(group)
        for group in user_groups:
            if str(group.id) not in group_rem_options:
                old_user.groups.remove(group)
        
        try:
            userprofile = UserProfile.objects.get(user=old_user)
            userprofile.role = role
            userprofile.save()
        except UserProfile.DoesNotExist:
            UserProfile.objects.create(user=old_user,role=role)
            
        return redirect('view_user')
    return render(request, "user/change_user.html", context)

@csrf_exempt
def change_password(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            user_id = data.get('user_id')
            new_password = data.get('password')

            if not user_id or not new_password:
                return JsonResponse({'error': 'ID utilisateur ou mot de passe manquant.'}, status=400)

            try:
                user = User.objects.get(id=user_id)
                user.set_password(new_password)
                user.save()
                return JsonResponse({'success': True})
            except User.DoesNotExist:
                return JsonResponse({'error': 'Utilisateur non trouvé.'}, status=404)
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Données JSON invalides.'}, status=400)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@permission_required('auth.delete_user', raise_exception=True)
def delete_user(request, user_id):
    user = get_object_or_404(User, id=user_id)
    user.delete()
    return redirect('view_user')

@permission_required('superapp.view_company', raise_exception=True)
def view_company(request):
    company = Company.objects.first()
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'company': company
    }

    if request.method == 'POST':
        name = request.POST.get('name', '')
        image = request.FILES.get('image')
        rcs_siret = request.POST.get('rcs_siret', '')
        vat_number = request.POST.get('vat_number', '')
        phone = request.POST.get('phone', '')
        email = request.POST.get('email', '')
        website = request.POST.get('website', '')
        website2 = request.POST.get('website2', '')
        address = request.POST.get('address', '')
        address_complement = request.POST.get('address_complement', '')
        postal_code = request.POST.get('postal_code', '')
        city = request.POST.get('city', '')
        country = request.POST.get('country', '')
        iban = request.POST.get('iban', '')
        bic = request.POST.get('bic', '')

        def save_image(file, company_name):
            """Génère un nom unique pour l'image et la sauvegarde."""
            ext = os.path.splitext(file.name)[1] or '.png'
            unique_name = f"{company_name}_{uuid.uuid4().hex}{ext}"
            folder = os.path.join(settings.MEDIA_ROOT, 'img/company')
            os.makedirs(folder, exist_ok=True)
            path = os.path.join(folder, unique_name)

            with open(path, 'wb') as f:
                for chunk in file.chunks():
                    f.write(chunk)
            return f'img/company/{unique_name}'

        if company:
            # Supprimer l'ancienne image si upload
            if image and company.image:
                old_image_path = os.path.join(settings.MEDIA_ROOT, company.image)
                if os.path.exists(old_image_path):
                    os.remove(old_image_path)

            company.name = name
            company.rcs_siret = rcs_siret
            company.vat_number = vat_number
            company.phone = phone
            company.email = email
            company.website = website
            company.website2 = website2
            company.address = address
            company.address_complement = address_complement
            company.postal_code = postal_code
            company.city = city
            company.country = country
            company.iban = iban
            company.bic = bic

            if image:
                company.image = save_image(image, name)

            company.save()
            message = "Les informations de l’entreprise ont été mises à jour."
        else:
            photo_path = save_image(image, name) if image else ''
            company = Company.objects.create(
                name=name,
                image=photo_path,
                rcs_siret=rcs_siret,
                vat_number=vat_number,
                phone=phone,
                email=email,
                website=website,
                website2=website2,
                address=address,
                address_complement=address_complement,
                postal_code=postal_code,
                city=city,
                country=country,
                iban=iban,
                bic=bic,
            )
            message = "Entreprise créée avec succès."

        context['success_message'] = message
        return render(request, 'company/view_company.html', context)

    return render(request, 'company/view_company.html', context)

@permission_required('superapp.view_category', raise_exception=True)
def view_category(request):
    categories = Category.objects.order_by('-id')
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'categories': categories
    }
    return render(request, 'category/view_category.html', context)

@csrf_exempt
def add_category(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            icon = data.get('icon')
            name = data.get('name')
            description = data.get('description')
            type = data.get('type')

            if not name or not type:
                return JsonResponse({'error': 'Nom et type de catégorie sont obligatoires.'}, status=400)

            Category.objects.create(
                icon=icon or '',
                name=name,
                description=description or '',
                type=type
            )

            return JsonResponse({'success': True})
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Données JSON invalides.'}, status=400)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def add_subcategory(request,category_id):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            name = data.get('name')
            description = data.get('description')

            if not name:
                return JsonResponse({'error': 'Nom de sous-catégorie est obligatoire.'}, status=400)

            SubCategory.objects.create(
                name=name,
                description=description or '',
                category_id=category_id
            )

            return JsonResponse({'success': True})
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Données JSON invalides.'}, status=400)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def get_category(request, category_id):
    if request.method == 'GET':
        try:
            category = Category.objects.get(id=category_id)
            data = {
                'icon': category.icon,
                'name': category.name,
                'description': category.description,
                'type': category.type,
            }
            return JsonResponse({'success': True, 'category': data})
        except Category.DoesNotExist:
            return JsonResponse({'error': 'Catégorie introuvable.'}, status=404)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def get_all_subcategories(request, category_id):
    if request.method == 'GET':
        try:
            subcategories = SubCategory.objects.filter(category_id=category_id)
            data = []  # liste vide par défaut

            for subcategory in subcategories:
                data.append({
                    'id': subcategory.id,
                    'name': subcategory.name,
                    'description': subcategory.description or '-',
                })

            return JsonResponse({'success': True, 'subcategories': data})
        except SubCategory.DoesNotExist:
            return JsonResponse({'success': True, 'subcategories': []})

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def get_subcategory(request, subcategory_id):
    if request.method == 'GET':
        try:
            subcategory = SubCategory.objects.get(id=subcategory_id)
            data = {
                'name': subcategory.name,
                'description': subcategory.description,
            }

            return JsonResponse({'success': True, 'subcategory': data})
        except SubCategory.DoesNotExist:
            return JsonResponse({'error': 'Sous-catégorie introuvable.'}, status=404)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def change_category(request, category_id):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            icon = data.get('icon')
            name = data.get('name')
            description = data.get('description')
            type = data.get('type')

            if not name or not type:
                return JsonResponse({'error': 'Nom et type de catégorie sont obligatoires.'}, status=400)

            try:
                category = Category.objects.get(id=category_id)
            except Category.DoesNotExist:
                return JsonResponse({'error': 'Catégorie introuvable.'}, status=404)

            # Mise à jour des champs
            category.icon = icon or ''
            category.name = name
            category.description = description or ''
            category.type = type
            category.save()

            return JsonResponse({'success': True})
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Données JSON invalides.'}, status=400)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def change_subcategory(request, subcategory_id):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            name = data.get('name')
            description = data.get('description')

            if not name:
                return JsonResponse({'error': 'Nom du sous-catégorie est obligatoire.'}, status=400)

            try:
                subcategory = SubCategory.objects.get(id=subcategory_id)
            except SubCategory.DoesNotExist:
                return JsonResponse({'error': 'Sous-catégorie introuvable.'}, status=404)

            # Mise à jour des champs
            subcategory.name = name
            subcategory.description = description or ''
            subcategory.save()

            return JsonResponse({'success': True})
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Données JSON invalides.'}, status=400)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@permission_required('auth.delete_category', raise_exception=True)
def delete_category(request, category_id):
    category = get_object_or_404(Category, id=category_id)
    category.delete()
    return redirect('view_category')

@permission_required('auth.delete_category', raise_exception=True)
def delete_subcategory(request, subcategory_id):
    subcategory = get_object_or_404(SubCategory, id=subcategory_id)
    subcategory.delete()
    return redirect('view_category')

@permission_required('superapp.view_category', raise_exception=True)
def view_variation(request):
    variations = Variation.objects.order_by('-id')
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'variations': variations
    }
    return render(request, 'variation/view_variation.html', context)

@csrf_exempt
def category_variation(request):
    return redirect('view_category')

@csrf_exempt
def add_variation(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            name = data.get('name')
            display_mode = data.get('display_mode')

            if not name:
                return JsonResponse({'error': 'Nom du varation est obligatoire.'}, status=400)

            Variation.objects.create(
                name=name,
                display_mode=display_mode
            )

            return JsonResponse({'success': True})
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Données JSON invalides.'}, status=400)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def change_variation(request, variation_id):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            name = data.get('name')
            display_mode = data.get('display_mode')

            if not name:
                return JsonResponse({'error': 'Nom du varation est obligatoire.'}, status=400)

            try:
                variation = Variation.objects.get(id=variation_id)
            except Variation.DoesNotExist:
                return JsonResponse({'error': 'Variation introuvable.'}, status=404)

            # Mise à jour des champs
            variation.name = name
            variation.display_mode = display_mode
            variation.save()

            return JsonResponse({'success': True})
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Données JSON invalides.'}, status=400)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def get_variation(request, variation_id):
    if request.method == 'GET':
        try:
            variation = Variation.objects.get(id=variation_id)
            data = {
                'name': variation.name,
                'display_mode': variation.display_mode,
            }

            return JsonResponse({'success': True, 'variation': data})
        except SubCategory.DoesNotExist:
            return JsonResponse({'error': 'variation introuvable.'}, status=404)

    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@permission_required('auth.delete_category', raise_exception=True)
def delete_variation(request, variation_id):
    variation = get_object_or_404(Variation, id=variation_id)
    attributes = Attribute.objects.filter(variation=variation)
    for attribute in attributes:
        if attribute and attribute.value:
                old_image_path = os.path.join(settings.MEDIA_ROOT, attribute.value)
                if os.path.exists(old_image_path):
                    os.remove(old_image_path)
    variation.delete()
    return redirect('view_variation')

@csrf_exempt
def get_all_attributes(request, variation_id):
    if request.method == 'GET':
        try:
            attributes = Attribute.objects.filter(variation_id=variation_id)
            data = []  # liste vide par défaut

            for attribute in attributes:
                data.append({
                    'id': attribute.id,
                    'name': attribute.value,
                })

            return JsonResponse({'success': True, 'attributes': data})
        except Attribute.DoesNotExist:
            return JsonResponse({'success': True, 'attributes': []})
    return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

@csrf_exempt
def add_attribut(request, variation_id):
    if request.method != 'POST':
        return JsonResponse({'error': 'Méthode non autorisée.'}, status=405)

    try:
        variation = Variation.objects.get(id=variation_id)
    except Variation.DoesNotExist:
        return JsonResponse({'error': 'Variation introuvable.'}, status=404)

    try:
        # Mode texte / bouton / liste / couleur
        if variation.display_mode in ['Bouton', 'Liste déroulante', 'Couleur']:
            data = json.loads(request.body)
            value = data.get('name')
            if not value:
                return JsonResponse({'error': 'Attribut obligatoire.'}, status=400)

        # Mode image
        elif variation.display_mode == 'Image':
            image_file = request.FILES.get('image')
            if not image_file:
                return JsonResponse({'error': 'Image obligatoire.'}, status=400)

            # Fonction pour sauvegarder l'image
            ext = os.path.splitext(image_file.name)[1].lower() or '.png'
            unique_name = f"{uuid.uuid4().hex}{ext}"
            folder = os.path.join(settings.MEDIA_ROOT, 'img', 'variation')
            os.makedirs(folder, exist_ok=True)
            path = os.path.join(folder, unique_name)
            with open(path, 'wb') as f:
                for chunk in image_file.chunks():
                    f.write(chunk)
            value = os.path.join('img', 'variation', unique_name)

        else:
            return JsonResponse({'error': 'Mode non supporté.'}, status=400)

        Attribute.objects.create(
            value=value,
            variation_id=variation_id
        )
        return JsonResponse({'success': True})

    except json.JSONDecodeError:
        return JsonResponse({'error': 'Données JSON invalides.'}, status=400)
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)

@permission_required('superapp.view_supplier', raise_exception=True)
def view_supplier(request):
    suppliers = Supplier.objects.order_by('-id')
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'suppliers': suppliers
    }
    return render(request, 'supplier/view_supplier.html', context)

@permission_required('superapp.add_supplier', raise_exception=True)
def add_supplier(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
    }

    if request.method == 'POST':
        # Champs du fournisseur
        name = request.POST.get('name', '').strip()
        supplier_number = request.POST.get('supplier_number', '').strip()
        rcs_siret = request.POST.get('rcs_siret', '').strip()
        vat_number = request.POST.get('vat_number', '').strip()
        contact_person = request.POST.get('contact_person', '').strip()
        email = request.POST.get('email', '').strip()
        phone = request.POST.get('phone', '').strip()
        website = request.POST.get('website', '').strip()
        rib_iban = request.POST.get('rib_iban', '').strip()
        internal_client_note = request.POST.get('internal_client_note', '').strip()

        # Adresse de facturation
        address = request.POST.get('address', '').strip()
        address_complement = request.POST.get('address_complement', '').strip()
        postal_code = request.POST.get('postal_code', '').strip()
        city = request.POST.get('city', '').strip()

        # Adresse de livraison (optionnelle)
        delivery_address = request.POST.get('delivery_address', '').strip()
        delivery_address_complement = request.POST.get('delivery_address_complement', '').strip()
        delivery_postal_code = request.POST.get('delivery_postal_code', '').strip()
        delivery_city = request.POST.get('delivery_city', '').strip()

        # Vérifications unicité
        if Supplier.objects.filter(supplier_number=supplier_number).exists():
            context['error_message'] = 'Le numéro de fournisseur existe déjà.'
            return render(request, 'supplier/add_supplier.html', context)

        if Supplier.objects.filter(name=name).exists():
            context['error_message'] = 'Le Nom ou Raison sociale existe déjà.'
            return render(request, 'supplier/add_supplier.html', context)

        if Supplier.objects.filter(rcs_siret=rcs_siret).exists():
            context['error_message'] = 'Le RCS/SIRET existe déjà.'
            return render(request, 'supplier/add_supplier.html', context)

        if vat_number and Supplier.objects.filter(vat_number=vat_number).exists():
            context['error_message'] = 'Le N° de TVA intercom existe déjà.'
            return render(request, 'supplier/add_supplier.html', context)

        if email and Supplier.objects.filter(email=email).exists():
            context['error_message'] = "L'adresse e-mail existe déjà."
            return render(request, 'supplier/add_supplier.html', context)

        if phone and Supplier.objects.filter(phone=phone).exists():
            context['error_message'] = 'Le N° Téléphone existe déjà.'
            return render(request, 'supplier/add_supplier.html', context)

        if website and Supplier.objects.filter(website=website).exists():
            context['error_message'] = 'Le Site web existe déjà.'
            return render(request, 'supplier/add_supplier.html', context)

        if rib_iban and Supplier.objects.filter(rib_iban=rib_iban).exists():
            context['error_message'] = 'Le RIB / IBAN existe déjà.'
            return render(request, 'supplier/add_supplier.html', context)

        # Création du fournisseur
        supplier = Supplier.objects.create(
            supplier_number=supplier_number,
            name=name,
            rcs_siret=rcs_siret,
            vat_number=vat_number or None,
            contact_person=contact_person or None,
            email=email or None,
            phone=phone or None,
            website=website or None,
            rib_iban=rib_iban or None,
            internal_client_note=internal_client_note or ""
        )

        # Adresse de facturation
        SupplierAddress.objects.create(
            supplier=supplier,
            address_type="Facturation",
            address=address,
            address_complement=address_complement or None,
            postal_code=postal_code,
            city=city,
        )

        # Adresse de livraison (seulement si renseignée)
        if delivery_address:
            SupplierAddress.objects.create(
                supplier=supplier,
                address_type="Livraison",
                address=delivery_address,
                address_complement=delivery_address_complement or None,
                postal_code=delivery_postal_code,
                city=delivery_city,
            )

        context['success_message'] = "Fournisseur ajouté avec succès ✅"
        return redirect('view_supplier')

    return render(request, 'supplier/add_supplier.html', context)

@permission_required('superapp.change_supplier', raise_exception=True)
def change_supplier(request,supplier_id):
    supplier = get_object_or_404(Supplier, id=supplier_id)
    try:
        billing_address = SupplierAddress.objects.filter(supplier=supplier, address_type="Facturation").first()
        delivery = SupplierAddress.objects.filter(supplier=supplier, address_type="Livraison").first()
    except SupplierAddress.DoesNotExist:
        billing_address = None
        delivery = None

    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'supplier': supplier,
        'billing_address':billing_address,
        'delivery':delivery
    }
    if request.method == 'POST':
        # Champs du fournisseur
        name = request.POST.get('name', '').strip()
        supplier_number = request.POST.get('supplier_number', '').strip()
        rcs_siret = request.POST.get('rcs_siret', '').strip()
        vat_number = request.POST.get('vat_number', '').strip()
        contact_person = request.POST.get('contact_person', '').strip()
        email = request.POST.get('email', '').strip()
        phone = request.POST.get('phone', '').strip()
        website = request.POST.get('website', '').strip()
        rib_iban = request.POST.get('rib_iban', '').strip()
        internal_client_note = request.POST.get('internal_client_note', '').strip()

        # Adresse de facturation
        address = request.POST.get('address', '').strip()
        address_complement = request.POST.get('address_complement', '').strip()
        postal_code = request.POST.get('postal_code', '').strip()
        city = request.POST.get('city', '').strip()

        # Adresse de livraison (optionnelle)
        delivery_address = request.POST.get('delivery_address', '').strip()
        delivery_address_complement = request.POST.get('delivery_address_complement', '').strip()
        delivery_postal_code = request.POST.get('delivery_postal_code', '').strip()
        delivery_city = request.POST.get('delivery_city', '').strip()

        # Vérifications unicité
        if Supplier.objects.filter(supplier_number=supplier_number).exclude(id=supplier_id).exists():
            context['error_message'] = 'Le numéro de fournisseur existe déjà.'
            return render(request, 'supplier/change_supplier.html', context)

        if Supplier.objects.filter(name=name).exclude(id=supplier_id).exists():
            context['error_message'] = 'Le Nom ou Raison sociale existe déjà.'
            return render(request, 'supplier/change_supplier.html', context)

        if Supplier.objects.filter(rcs_siret=rcs_siret).exclude(id=supplier_id).exists():
            context['error_message'] = 'Le RCS/SIRET existe déjà.'
            return render(request, 'supplier/change_supplier.html', context)

        if vat_number and Supplier.objects.filter(vat_number=vat_number).exclude(id=supplier_id).exists():
            context['error_message'] = 'Le N° de TVA intercom existe déjà.'
            return render(request, 'supplier/change_supplier.html', context)

        if email and Supplier.objects.filter(email=email).exclude(id=supplier_id).exists():
            context['error_message'] = "L'adresse e-mail existe déjà."
            return render(request, 'supplier/change_supplier.html', context)

        if phone and Supplier.objects.filter(phone=phone).exclude(id=supplier_id).exists():
            context['error_message'] = 'Le N° Téléphone existe déjà.'
            return render(request, 'supplier/change_supplier.html', context)

        if website and Supplier.objects.filter(website=website).exclude(id=supplier_id).exists():
            context['error_message'] = 'Le Site web existe déjà.'
            return render(request, 'supplier/change_supplier.html', context)

        if rib_iban and Supplier.objects.filter(rib_iban=rib_iban).exclude(id=supplier_id).exists():
            context['error_message'] = 'Le RIB / IBAN existe déjà.'
            return render(request, 'supplier/change_supplier.html', context)

        # Création du fournisseur
        supplier.supplier_number=supplier_number
        supplier.name=name
        supplier.rcs_siret=rcs_siret
        supplier.vat_number=vat_number or None
        supplier.contact_person=contact_person or None
        supplier.email=email or None
        supplier.phone=phone or None
        supplier.website=website or None
        supplier.rib_iban=rib_iban or None
        supplier.internal_client_note=internal_client_note or ""
        supplier.save()

        if billing_address:
            billing_address.address=address
            billing_address.address_complement=address_complement or None
            billing_address.postal_code=postal_code
            billing_address.city=city
            billing_address.save()
        else:
            SupplierAddress.objects.create(
                supplier=supplier,
                address_type="Facturation",
                address=address,
                address_complement=address_complement or None,
                postal_code=postal_code,
                city=city,
            )
            
        if delivery:
            delivery.address=delivery_address
            delivery.address_complement=delivery_address_complement or None
            delivery.postal_code=delivery_postal_code
            delivery.city=delivery_city
            delivery.save()
        else:
            if delivery_address:
                SupplierAddress.objects.create(
                    supplier=supplier,
                    address_type="Livraison",
                    address=delivery_address,
                    address_complement=delivery_address_complement or None,
                    postal_code=delivery_postal_code,
                    city=delivery_city,
                )

        context['success_message'] = "Fournisseur ajouté avec succès ✅"
        return redirect('view_supplier')
    return render(request, 'supplier/change_supplier.html', context)

@permission_required('superapp.delete_supplier', raise_exception=True)
def delete_supplier(request,supplier_id):
    supplier = get_object_or_404(Supplier, id=supplier_id)
    supplier.delete()
    return redirect('view_supplier')

def get_supplier(request, supplier_id):
    try:
        supplier = Supplier.objects.get(id=supplier_id)

        # Récupération des adresses liées
        addresses = SupplierAddress.objects.filter(supplier=supplier).values(
            "id",
            "address_type",
            "address",
            "address_complement",
            "postal_code",
            "city",
        )

        # Construction des données du fournisseur
        data = {
            "id": supplier.id,
            "supplier_number": supplier.supplier_number,
            "name": supplier.name,
            "rcs_siret": supplier.rcs_siret,
            "vat_number": supplier.vat_number,
            "contact_person": supplier.contact_person,
            "email": supplier.email,
            "phone": supplier.phone,
            "website": supplier.website,
            "rib_iban": supplier.rib_iban,
            "internal_client_note": supplier.internal_client_note,
            "addresses": list(addresses),  # conversion en liste
        }

        return JsonResponse({"success": True, "supplier": data})

    except Supplier.DoesNotExist:
        return JsonResponse({"success": False, "supplier": None})

@permission_required('superapp.view_client', raise_exception=True)
def view_client(request):
    clients = Client.objects.order_by('-id')
    clients_data = []
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    for client in clients:
        clientprofessionnel = ClientProfessionnel.objects.filter(client=client).first()
        clients_data.append({
            'id': client.id,
            'contact_last_name': client.contact_last_name,
            'contact_first_name': client.contact_first_name,
            'phone_number': client.phone_number,
            'client_type': client.client_type,
            'company': clientprofessionnel.raison_sociale if clientprofessionnel else '-'
        })
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'clients': clients_data
    }
    return render(request, 'client/view_client.html', context)

@permission_required('superapp.add_client', raise_exception=True)
def add_client(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
    }
    if request.method == 'POST':
        client_type = request.POST.get('client_type', '').strip()
        contact_last_name = request.POST.get('contact_last_name', '').strip()
        contact_first_name = request.POST.get('contact_first_name', '').strip()
        phone_number = request.POST.get('phone_number', '').strip()
        email = request.POST.get('email', '').strip()
        internal_note = request.POST.get('internal_note', '').strip()
        
        # Adresse de facturation
        address = request.POST.get('address', '').strip()
        address_complement = request.POST.get('address_complement', '').strip()
        postal_code = request.POST.get('postal_code', '').strip()
        city = request.POST.get('city', '').strip()

        # Adresse de livraison (optionnelle)
        delivery_address = request.POST.get('delivery_address', '').strip()
        delivery_address_complement = request.POST.get('delivery_address_complement', '').strip()
        delivery_postal_code = request.POST.get('delivery_postal_code', '').strip()
        delivery_city = request.POST.get('delivery_city', '').strip()
        delivery_contact_name = request.POST.get('delivery_contact_name', '').strip()
        delivery_contact_phone = request.POST.get('delivery_contact_phone', '').strip()
        
        # Personne au profit de la facture
        last_name = request.POST.get('last_name', '').strip()
        first_name = request.POST.get('first_name', '').strip()
            
        if not client_type or not contact_last_name or not contact_first_name or not phone_number or not email:
            context['error_message'] = 'Les champs sont obligatoire.'
            return render(request, 'client/add_client.html', context)

        client = Client.objects.create(
            client_type=client_type,
            contact_last_name=contact_last_name,
            contact_first_name=contact_first_name,
            phone_number=phone_number,
            internal_note=internal_note,
            email=email
        )
        if client_type == "Particulier":
            birth_date = request.POST.get('birth_date', '')
            id_number = request.POST.get('id_number', '')
            id_document_type = request.POST.get('id_document_type', '')
            birth_date = request.POST.get('birth_date', '')
            id_document_file = request.FILES.get('id_document_file')

            def save_image_or_document(file, id_number):
                """
                Sauvegarde une image ou un document PDF avec un nom unique.

                :param file: fichier uploadé
                :param id_number: identifiant pour nommer le fichier
                :return: chemin relatif dans MEDIA_ROOT
                """
                # Extensions autorisées
                allowed_extensions = ['.png', '.jpg', '.jpeg', '.gif', '.pdf']
                ext = os.path.splitext(file.name)[1].lower()

                if ext not in allowed_extensions:
                    raise ValueError("Format de fichier non autorisé.")

                # Nom unique
                unique_name = f"{id_number}_{uuid.uuid4().hex}{ext}"

                # Dossier de sauvegarde
                folder = os.path.join(settings.MEDIA_ROOT, 'id_documents')
                os.makedirs(folder, exist_ok=True)

                path = os.path.join(folder, unique_name)

                # Sauvegarde du fichier
                with default_storage.open(path, 'wb+') as destination:
                    for chunk in file.chunks():
                        destination.write(chunk)

                # Retourne le chemin relatif pour MEDIA_URL
                return os.path.join('id_documents', unique_name)
            
            if birth_date and id_number and id_document_type and id_document_file:
                IndividualClient.objects.create(
                    client=client,
                    birth_date=birth_date,
                    id_number=id_number,
                    id_document_type=id_document_type,
                    id_document_file=save_image_or_document(id_document_file, id_number),
                )
            
            # Adresse de facturation
            if address:
                Address.objects.create(
                    client=client,
                    address_type="Facturation",
                    address_line=address,
                    address_complement=address_complement or None,
                    postal_code=postal_code,
                    city=city,
                )

            # Adresse de livraison (seulement si renseignée)
            if delivery_address:
                Address.objects.create(
                    client=client,
                    address_type="Livraison",
                    address_line=delivery_address,
                    address_complement=delivery_address_complement or None,
                    postal_code=delivery_postal_code,
                    city=delivery_city,
                    delivery_contact_phone=delivery_contact_phone,
                    delivery_contact_name=delivery_contact_name
                )
            
            if last_name and first_name:
                InvoicePerson.objects.create(
                    client=client,
                    last_name=last_name,
                    first_name=first_name
                )
        
        elif client_type == "Professionnel":
            name = request.POST.get('name', '')
            rcs_siret = request.POST.get('rcs_siret', '')
            numero_tva = request.POST.get('numero_tva', '')
            site_web = request.POST.get('site_web', '')
            
            if name and rcs_siret and numero_tva:
                ClientProfessionnel.objects.create(
                    client=client,
                    raison_sociale=name,
                    rcs_siret=rcs_siret,
                    numero_tva=numero_tva,
                    site_web=site_web
                )
                
            # Adresse de facturation
            if address:
                Address.objects.create(
                    client=client,
                    address_type="Facturation",
                    address_line=address,
                    address_complement=address_complement or None,
                    postal_code=postal_code,
                    city=city,
                    delivery_contact_phone=delivery_contact_phone,
                    delivery_contact_name=delivery_contact_name
                )

            # Adresse de livraison (seulement si renseignée)
            if delivery_address:
                Address.objects.create(
                    client=client,
                    address_type="Livraison",
                    address_line=delivery_address,
                    address_complement=delivery_address_complement or None,
                    postal_code=delivery_postal_code,
                    city=delivery_city,
                    delivery_contact_phone=delivery_contact_phone,
                    delivery_contact_name=delivery_contact_name
                )
                
            if last_name and first_name:
                InvoicePerson.objects.create(
                    client=client,
                    last_name=last_name,
                    first_name=first_name
                )

        context['success_message'] = "Client ajouté avec succès ✅"
        return redirect('view_client')
    return render(request, 'client/add_client.html', context)

@permission_required('superapp.change_client', raise_exception=True)
def change_client(request, client_id):
    client = get_object_or_404(Client, id=client_id)
    old_client_type = client.client_type
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()

    # Récupérer les informations spécifiques selon le type de client
    individual_info = None
    professionnel_info = None
    
    try:
        individual_info = IndividualClient.objects.filter(client=client).first()
    except IndividualClient.DoesNotExist:
        pass

    try:
        professionnel_info = ClientProfessionnel.objects.filter(client=client).first()
    except ClientProfessionnel.DoesNotExist:
        pass

    billing = Address.objects.filter(client=client,address_type="Facturation").first()
    delivery = Address.objects.filter(client=client,address_type="Livraison").first()

    # Récupérer une seule facture
    invoice = InvoicePerson.objects.filter(client=client).first()

    clientData = {
        "client": {
            "id": client.id,
            "client_type": client.client_type,
            "contact_last_name": client.contact_last_name,
            "contact_first_name": client.contact_first_name,
            "phone_number": client.phone_number,
            "email": client.email,
            "internal_note": client.internal_note
        },
        "individual_info": {
            "birth_date": getattr(individual_info, "birth_date", ""),
            "id_number": getattr(individual_info, "id_number", ""),
            "id_document_type": getattr(individual_info, "id_document_type", ""),
            "id_document_file": getattr(individual_info, "id_document_file", "")
        },
        "professionnel_info": {
            "raison_sociale": getattr(professionnel_info, "raison_sociale", ""),
            "rcs_siret": getattr(professionnel_info, "rcs_siret", ""),
            "numero_tva": getattr(professionnel_info, "numero_tva", ""),
            "site_web": getattr(professionnel_info, "site_web", "")
        },
        "billing_address": {
            "address_type": getattr(billing, "address_type", ""),
            "delivery_contact_name": getattr(billing, "delivery_contact_name", ""),
            "delivery_contact_phone": getattr(billing, "delivery_contact_phone", ""),
            "address_line": getattr(billing, "address_line", ""),
            "address_complement": getattr(billing, "address_complement", ""),
            "postal_code": getattr(billing, "postal_code", ""),
            "city": getattr(billing, "city", "")
        },
        "delivery_address": {
            "address_type": getattr(delivery, "address_type", ""),
            "delivery_contact_name": getattr(delivery, "delivery_contact_name", ""),
            "delivery_contact_phone": getattr(delivery, "delivery_contact_phone", ""),
            "address_line": getattr(delivery, "address_line", ""),
            "address_complement": getattr(delivery, "address_complement", ""),
            "postal_code": getattr(delivery, "postal_code", ""),
            "city": getattr(delivery, "city", "")
        },
        "invoice": {
            "first_name": getattr(invoice, "first_name", ""),
            "last_name": getattr(invoice, "last_name", "")
        }
    }

    context = {
        'first_name': first_name,
        'last_name': last_name,
        'client': client,
        "clientData": json.dumps(clientData, cls=DjangoJSONEncoder) 
    }
    
    if request.method == 'POST':
        client_type = request.POST.get('client_type', '').strip()
        contact_last_name = request.POST.get('contact_last_name', '').strip()
        contact_first_name = request.POST.get('contact_first_name', '').strip()
        phone_number = request.POST.get('phone_number', '').strip()
        email = request.POST.get('email', '').strip()
        internal_note = request.POST.get('internal_client_note', '').strip()
        
        # Adresse de facturation
        address = request.POST.get('address', '').strip()
        address_complement = request.POST.get('address_complement', '').strip()
        postal_code = request.POST.get('postal_code', '').strip()
        city = request.POST.get('city', '').strip()

        # Adresse de livraison (optionnelle)
        delivery_address = request.POST.get('delivery_address', '').strip()
        delivery_address_complement = request.POST.get('delivery_address_complement', '').strip()
        delivery_postal_code = request.POST.get('delivery_postal_code', '').strip()
        delivery_city = request.POST.get('delivery_city', '').strip()
        delivery_contact_name = request.POST.get('delivery_contact_name', '').strip()
        delivery_contact_phone = request.POST.get('delivery_contact_phone', '').strip()
        
        # Personne au profit de la facture
        last_name = request.POST.get('last_name', '').strip()
        first_name = request.POST.get('first_name', '').strip()
            
        if not client_type or not contact_last_name or not contact_first_name or not phone_number or not email:
            context['error_message'] = 'Les champs sont obligatoire.'
            return render(request, 'client/change_client.html', context)

        client.client_type=client_type
        client.contact_last_name=contact_last_name
        client.contact_first_name=contact_first_name
        client.phone_number=phone_number
        client.internal_note=internal_note
        client.email=email
        client.save()
        
        if old_client_type != client_type:
            # Supprimer IndividualClient lié
            try:
                individual = IndividualClient.objects.get(client=client)
                if individual and individual.id_document_file:
                    old_image_path = os.path.join(settings.MEDIA_ROOT, individual.id_document_file)
                    if os.path.exists(old_image_path):
                        os.remove(old_image_path)
                individual.delete()
            except IndividualClient.DoesNotExist:
                pass

            # Supprimer ClientProfessionnel lié
            try:
                professionnel = ClientProfessionnel.objects.get(client=client)
                professionnel.delete()
            except ClientProfessionnel.DoesNotExist:
                pass
        
        if client_type == "Particulier":
            birth_date = request.POST.get('birth_date', '')
            id_number = request.POST.get('id_number', '')
            id_document_type = request.POST.get('id_document_type', '')
            birth_date = request.POST.get('birth_date', '')
            id_document_file = request.FILES.get('id_document_file')

            def save_image_or_document(file, id_number):
                """
                Sauvegarde une image ou un document PDF avec un nom unique.

                :param file: fichier uploadé
                :param id_number: identifiant pour nommer le fichier
                :return: chemin relatif dans MEDIA_ROOT
                """
                # Extensions autorisées
                allowed_extensions = ['.png', '.jpg', '.jpeg', '.gif', '.pdf']
                ext = os.path.splitext(file.name)[1].lower()

                if ext not in allowed_extensions:
                    raise ValueError("Format de fichier non autorisé.")

                # Nom unique
                unique_name = f"{id_number}_{uuid.uuid4().hex}{ext}"

                # Dossier de sauvegarde
                folder = os.path.join(settings.MEDIA_ROOT, 'id_documents')
                os.makedirs(folder, exist_ok=True)

                path = os.path.join(folder, unique_name)

                # Sauvegarde du fichier
                with default_storage.open(path, 'wb+') as destination:
                    for chunk in file.chunks():
                        destination.write(chunk)

                # Retourne le chemin relatif pour MEDIA_URL
                return os.path.join('id_documents', unique_name)
            
            if birth_date and id_number and id_document_type and id_document_file:
                if individual_info:
                    individual_info.client=client
                    individual_info.birth_date=birth_date
                    individual_info.id_number=id_number
                    individual_info.id_document_type=id_document_type
                    individual_info.id_document_file=save_image_or_document(id_document_file, id_number)
                    individual_info.save()
                else:
                    IndividualClient.objects.create(
                        client=client,
                        birth_date=birth_date,
                        id_number=id_number,
                        id_document_type=id_document_type,
                        id_document_file=save_image_or_document(id_document_file, id_number),
                    )
            else:
                if individual_info:
                    individual_info.delete()
            
            # Adresse de facturation
            if address:
                if billing:
                    billing.client=client
                    billing.address_type="Facturation"
                    billing.address_line=address
                    billing.address_complement=address_complement or None
                    billing.postal_code=postal_code
                    billing.city=city
                    billing.delivery_contact_phone=delivery_contact_phone
                    billing.delivery_contact_name=delivery_contact_name
                    billing.save()
                else:
                    Address.objects.create(
                        client=client,
                        address_type="Facturation",
                        address_line=address,
                        address_complement=address_complement or None,
                        postal_code=postal_code,
                        city=city,
                        delivery_contact_phone=delivery_contact_phone,
                        delivery_contact_name=delivery_contact_name
                    )
            else:
                if billing:
                    billing.delete()

            # Adresse de livraison (seulement si renseignée)
            if delivery_address:
                if delivery:
                    delivery.client=client
                    delivery.address_type="Livraison"
                    delivery.address_line=delivery_address
                    delivery.address_complement=delivery_address_complement or None
                    delivery.postal_code=delivery_postal_code
                    delivery.city=delivery_city
                    delivery.delivery_contact_phone=delivery_contact_phone
                    delivery.delivery_contact_name=delivery_contact_name
                    delivery.save()
                else:
                    Address.objects.create(
                        client=client,
                        address_type="Livraison",
                        address_line=delivery_address,
                        address_complement=delivery_address_complement or None,
                        postal_code=delivery_postal_code,
                        city=delivery_city,
                        delivery_contact_phone=delivery_contact_phone,
                        delivery_contact_name=delivery_contact_name
                    )
            else:
                if delivery_address:
                    delivery_address.delete()
            
            if last_name and first_name:
                if invoice:
                    invoice.client=client
                    invoice.last_name=last_name
                    invoice.first_name=first_name
                    invoice.save()
                else:
                    InvoicePerson.objects.create(
                        client=client,
                        last_name=last_name,
                        first_name=first_name
                    )
            else:
                if invoice:
                    invoice.delete()
            
        elif client_type == "Professionnel":
            name = request.POST.get('name', '')
            rcs_siret = request.POST.get('rcs_siret', '')
            numero_tva = request.POST.get('numero_tva', '')
            site_web = request.POST.get('site_web', '')
            
            if name and rcs_siret and numero_tva:
                if professionnel_info:
                    professionnel_info.client=client
                    professionnel_info.raison_sociale=name
                    professionnel_info.rcs_siret=rcs_siret
                    professionnel_info.numero_tva=numero_tva
                    professionnel_info.site_web=site_web
                    professionnel_info.save()
                else:
                    ClientProfessionnel.objects.create(
                        client=client,
                        raison_sociale=name,
                        rcs_siret=rcs_siret,
                        numero_tva=numero_tva,
                        site_web=site_web
                    )
                
            # Adresse de facturation
            if address:
                if billing:
                    billing.client=client
                    billing.address_type="Facturation"
                    billing.address_line=address
                    billing.address_complement=address_complement or None
                    billing.postal_code=postal_code
                    billing.city=city
                    billing.delivery_contact_phone=delivery_contact_phone
                    billing.delivery_contact_name=delivery_contact_name
                    billing.save()
                else:
                    Address.objects.create(
                        client=client,
                        address_type="Facturation",
                        address_line=address,
                        address_complement=address_complement or None,
                        postal_code=postal_code,
                        city=city,
                        delivery_contact_phone=delivery_contact_phone,
                        delivery_contact_name=delivery_contact_name
                    )
            else:
                if billing:
                    billing.delete()

            # Adresse de livraison (seulement si renseignée)
            if delivery_address:
                if delivery:
                    delivery.client=client
                    delivery.address_type="Livraison"
                    delivery.address_line=delivery_address
                    delivery.address_complement=delivery_address_complement or None
                    delivery.postal_code=delivery_postal_code
                    delivery.city=delivery_city
                    delivery.delivery_contact_phone=delivery_contact_phone
                    delivery.delivery_contact_name=delivery_contact_name
                    delivery.save()
                else:
                    Address.objects.create(
                        client=client,
                        address_type="Livraison",
                        address_line=delivery_address,
                        address_complement=delivery_address_complement or None,
                        postal_code=delivery_postal_code,
                        city=delivery_city,
                        delivery_contact_phone=delivery_contact_phone,
                        delivery_contact_name=delivery_contact_name
                    )
            else:
                if delivery:
                    delivery.delete()
            
            if last_name and first_name:
                if invoice:
                    invoice.client=client
                    invoice.last_name=last_name
                    invoice.first_name=first_name
                    invoice.save()
                else:
                    InvoicePerson.objects.create(
                        client=client,
                        last_name=last_name,
                        first_name=first_name
                    )
            else:
                if invoice:
                    invoice.delete()
                    
        context['success_message'] = "Client ajouté avec succès ✅"
        return redirect('view_client')

    return render(request, 'client/change_client.html', context)


@permission_required('superapp.delete_client', raise_exception=True)
def delete_client(request, client_id):
    client = get_object_or_404(Client, id=client_id)
    individualclient = IndividualClient.objects.filter(client=client).first()

    if individualclient and individualclient.id_document_file:
        old_image_path = os.path.join(settings.MEDIA_ROOT, individualclient.id_document_file)
        if os.path.exists(old_image_path):
            os.remove(old_image_path)

    client.delete()
    return redirect('view_client')

def clean_decimal(val):
    if val is None:
        return Decimal(0)
    if isinstance(val, str):
        val = val.replace(' ', '').replace(',', '.').strip()
    try:
        return round(Decimal(val), 2)
    except:
        return Decimal(0)

@permission_required('superapp.view_product', raise_exception=True)
def view_product(request):
    products = Product.objects.order_by('-id')
    data = []
    for product in products:
        attributes = ProductAttribute.objects.filter(product=product)

        for attribute in attributes:
            stocks = Stock.objects.filter(product=product).order_by('date')

            for stock in stocks:
                item = (
                    StockItem.objects
                    .filter(stock=stock, attribute=attribute.attribute, quantity__gt=0)  # ✅ ici
                    .order_by("id")
                    .first()
                )

                if item:
                    attribute.purchase_price = item.purchase_price
                    attribute.selling_price = item.selling_price
                    attribute.save()
                    break 
            
    for product in products:
        productattributes = ProductAttribute.objects.filter(product=product)
        count = productattributes.count()

        if count == 0:
            type_label = "Simple"
        elif count == 1:
            type_label = "Simple"
        else:
            type_label = f"Variable ({count})"

        data.append({
            'id': product.id,
            'name': product.name,
            'subcategory': product.subcategory.name if product.subcategory else None,
            'supplier': product.supplier.name if product.supplier else None,
            'image': product.image if product.image else None,
            'type': type_label,
            'reference': product.reference
        })
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'products': data
    }
    return render(request, 'product/view_product.html', context)

def get_product_attribut(request,product_id):
    try:
        data = []
        attributes = ProductAttribute.objects.filter(product_id=product_id)
        if attributes:
            attribute = attributes.first()
            variation = attribute.attribute.variation.name
        for item in attributes:
            data.append({
                'attribute': item.attribute.value,
                'barcode': item.barcode,
                'url': item.url,
                'purchase_price': float(item.purchase_price),
                'selling_price': float(item.selling_price)
            })

        return JsonResponse({"success": True, "attributes": data,"variation":variation})

    except ProductAttribute.DoesNotExist:
        return JsonResponse({"success": False, "attributes": []})
    
@permission_required('superapp.add_product', raise_exception=True)
def add_product(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    categories = Category.objects.filter(type="Produit").order_by("name")
    suppliers = Supplier.objects.order_by("name")
    variations = Variation.objects.order_by("name")
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'categories':categories,
        'suppliers':suppliers,
        'variations':variations,
    }
    if request.method == 'POST':
        name = request.POST.get('name', '').strip()
        unit = request.POST.get('unit', '').strip()
        subcategory_id = request.POST.get('subcategory', '').strip()
        category_id = request.POST.get('category', '').strip()
        stock_alert = request.POST.get('stock_alert', '').strip()
        reference = request.POST.get('reference', '').strip()
        description = request.POST.get('description', '').strip()
        supplier_id = request.POST.get('supplier', '').strip()
        image = request.FILES.get('image')

        attributes = request.POST.getlist('attribute[]')
        barcodes = request.POST.getlist('barcode[]')
        urls = request.POST.getlist('url[]')
        purchase_prices = request.POST.getlist('purchase_price[]')
        selling_prices = request.POST.getlist('selling_price[]')
        
        def save_image_or_document(file, reference):
            allowed_extensions = ['.png', '.jpg', '.jpeg', '.gif']
            ext = os.path.splitext(file.name)[1].lower()

            if ext not in allowed_extensions:
                raise ValueError("Format de fichier non autorisé.")

            # Nom unique
            unique_name = f"{reference}_{uuid.uuid4().hex}{ext}"

            # Dossier de sauvegarde
            folder = os.path.join(settings.MEDIA_ROOT, 'img/products')
            os.makedirs(folder, exist_ok=True)

            path = os.path.join(folder, unique_name)

            # Sauvegarde du fichier
            with default_storage.open(path, 'wb+') as destination:
                for chunk in file.chunks():
                    destination.write(chunk)

            # Retourne le chemin relatif pour MEDIA_URL
            return os.path.join('img/products', unique_name)
        
        if Product.objects.filter(name=name).exists():
            context['error_message'] = 'Cette désignation est déjà utilisée.'
            return render(request, 'product/add_product.html', context)
        
        if Product.objects.filter(reference=reference).exists():
            context['error_message'] = 'Cette référence interne / UGS est déjà utilisée.'
            return render(request, 'product/add_product.html', context)
        
        product = Product.objects.create(
            name=name,
            unit=unit,
            subcategory_id=subcategory_id,
            category_id=category_id,
            stock_alert=stock_alert,
            description=description,
            reference=reference,
            supplier_id=supplier_id,
            image=save_image_or_document(image,reference)
        )
        
        for i in range(len(barcodes)):
            if barcodes[i]:
                ProductAttribute.objects.create(
                    attribute_id=int(attributes[i]),
                    product=product,
                    barcode=barcodes[i],
                    url=urls[i] if urls[i] else "",
                    purchase_price=clean_decimal(purchase_prices[i]),
                    selling_price=clean_decimal(selling_prices[i])
                )
        return redirect('view_product')
    return render(request, 'product/add_product.html', context)

@permission_required('superapp.change_product', raise_exception=True)
def change_product(request,product_id):
    product = get_object_or_404(Product, id=product_id)
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    categories = Category.objects.filter(type="Produit").order_by("name")
    suppliers = Supplier.objects.order_by("name")
    variations = Variation.objects.order_by("name")
    try:
        attributes = ProductAttribute.objects.filter(product=product)
        data = []  # liste vide par défaut
        for item in attributes:
            variation_id = item.attribute.variation.id
            data.append({
                'id': item.id,
                'attribute_id': item.attribute.id,
                'barcode': item.barcode,
                'url': item.url,
                'purchase_price': float(item.purchase_price),
                'selling_price': float(item.selling_price)
            })
    except ProductAttribute.DoesNotExist:
        data = []
    
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'categories':categories,
        'suppliers':suppliers,
        'variations':variations,
        'product': product,
        'variation_id':variation_id,
        'productattributes': json.dumps(data)
    }
    if request.method == 'POST':
        name = request.POST.get('name', '').strip()
        unit = request.POST.get('unit', '').strip()
        subcategory_id = request.POST.get('subcategory', '').strip()
        category_id = request.POST.get('category', '').strip()
        stock_alert = request.POST.get('stock_alert', '').strip()
        reference = request.POST.get('reference', '').strip()
        description = request.POST.get('description', '').strip()
        supplier_id = request.POST.get('supplier', '').strip()
        image = request.FILES.get('image')

        attributes = request.POST.getlist('attribute[]')
        barcodes = request.POST.getlist('barcode[]')
        urls = request.POST.getlist('url[]')
        purchase_prices = request.POST.getlist('purchase_price[]')
        selling_prices = request.POST.getlist('selling_price[]')
        
        def save_image_or_document(file, reference):
            allowed_extensions = ['.png', '.jpg', '.jpeg', '.gif']
            ext = os.path.splitext(file.name)[1].lower()

            if ext not in allowed_extensions:
                raise ValueError("Format de fichier non autorisé.")

            # Nom unique
            unique_name = f"{reference}_{uuid.uuid4().hex}{ext}"

            # Dossier de sauvegarde
            folder = os.path.join(settings.MEDIA_ROOT, 'img/products')
            os.makedirs(folder, exist_ok=True)

            path = os.path.join(folder, unique_name)

            # Sauvegarde du fichier
            with default_storage.open(path, 'wb+') as destination:
                for chunk in file.chunks():
                    destination.write(chunk)

            # Retourne le chemin relatif pour MEDIA_URL
            return os.path.join('img/products', unique_name)
        
        if Product.objects.filter(name=name).exclude(id=product_id).exists():
            context['error_message'] = 'Cette désignation est déjà utilisée.'
            return render(request, 'product/change_product.html', context)
        
        if Product.objects.filter(reference=reference).exclude(id=product_id).exists():
            context['error_message'] = 'Cette référence interne / UGS est déjà utilisée.'
            return render(request, 'product/change_product.html', context)
        
        product.name=name
        product.unit=unit
        product.subcategory_id=subcategory_id
        product.category_id=category_id
        product.stock_alert=stock_alert
        product.description=description
        product.reference=reference
        product.supplier_id=supplier_id
        if image:
            if product and product.image:
                old_image_path = os.path.join(settings.MEDIA_ROOT, product.image)
                if os.path.exists(old_image_path):
                    os.remove(old_image_path)
                    
            image=save_image_or_document(image,reference)
        product.save()
        
        try:
            ProductAttribute.objects.filter(product=product).delete()
        except ProductAttribute.DoesNotExist:
            pass
    
        attributes_map = {
            int(attributes[i]): (barcodes[i], urls[i], clean_decimal(purchase_prices[i]), clean_decimal(selling_prices[i]))
            for i in range(len(barcodes))
            if barcodes[i]
        }

        # Création des attributs
        for attr_id, (barcode, url, purchase_price, selling_price) in attributes_map.items():
            ProductAttribute.objects.create(
                attribute_id=attr_id,
                product=product,
                barcode=barcode,
                url=url or "",
                purchase_price=purchase_price,
                selling_price=selling_price
            )

        # Mise à jour des prix
        attributes_qs = ProductAttribute.objects.filter(product=product)
        stocks = Stock.objects.filter(product=product).order_by('date')

        for attribute in attributes_qs:
            if attribute.attribute_id in attributes_map:
                for stock in stocks:
                    item = StockItem.objects.filter(
                        stock=stock, attribute=attribute.attribute, quantity__gt=0
                    ).order_by("id").first()

                    if item:
                        item.purchase_price = attributes_map[attribute.attribute_id][2]
                        item.selling_price = attributes_map[attribute.attribute_id][3]
                        item.save()
                        break

                                
        return redirect('view_product')
    return render(request, 'product/change_product.html', context)


@permission_required('superapp.delete_product', raise_exception=True)
def delete_product(request,product_id):
    product = get_object_or_404(Product, id=product_id)
    if product and product.image:
        old_image_path = os.path.join(settings.MEDIA_ROOT, product.image)
        if os.path.exists(old_image_path):
            os.remove(old_image_path)
    product.delete()
    return redirect('view_product')

def get_subcategory_by_category(request, category_id):
    try:
        subcategories = SubCategory.objects.filter(category_id=category_id)
        data = []  # liste vide par défaut

        for subcategory in subcategories:
            data.append({
            'id': subcategory.id,
            'name': subcategory.name,
        })

        return JsonResponse({'success': True, 'subcategories': data})
    except SubCategory.DoesNotExist:
        return JsonResponse({'success': True, 'subcategories': []})

def get_attribute_by_variation(request, variation_id):
    try:
        variation = Variation.objects.filter(id=variation_id).first()
        try:
            attributes = Attribute.objects.filter(variation=variation)
            data = []
            for attribute in attributes:
                data.append({
                'id': attribute.id,
                'name': attribute.value,
            })

            return JsonResponse({'success': True, 'attributes': data})
        except Attribute.DoesNotExist:
            return JsonResponse({'success': True, 'attributes': []})
    except Variation.DoesNotExist:
        return JsonResponse({'success': True, 'attributes': []})

@permission_required('superapp.view_customerservice', raise_exception=True)
def view_customerservice(request):
    services = CustomerService.objects.order_by('-id')
    data = []
    for service in services:
        productattributes = CustomerServiceAttribute.objects.filter(customerservice=service)
        count = productattributes.count()

        if count == 0:
            type_label = "Simple"
        elif count == 1:
            type_label = "Simple"
        else:
            type_label = f"Variable ({count})"

        data.append({
            'id': service.id,
            'name': service.name,
            'subcategory': service.subcategory.name if service.subcategory else None,
            'supplier': service.supplier.name if service.supplier else None,
            'image': service.image if service.image else None,
            'type': type_label,
            'reference': service.reference
        })
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'services': data
    }
    return render(request, 'customerservice/view_customerservice.html', context)
    
@permission_required('superapp.add_customerservice', raise_exception=True)
def add_customerservice(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    categories = Category.objects.filter(type="Service").order_by("name")
    suppliers = Supplier.objects.order_by("name")
    variations = Variation.objects.order_by("name")
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'categories': categories,
        'suppliers':suppliers,
        'variations':variations
    }
    if request.method == 'POST':
        name = request.POST.get('name', '').strip()
        unit = request.POST.get('unit', '').strip()
        subcategory_id = request.POST.get('subcategory', '').strip()
        category_id = request.POST.get('category', '').strip()
        reference = request.POST.get('reference', '').strip()
        description = request.POST.get('description', '').strip()
        supplier_id = request.POST.get('supplier', '').strip()
        image = request.FILES.get('image')

        attributes = request.POST.getlist('attribute[]')
        purchase_prices = request.POST.getlist('purchase_price[]')
        selling_prices = request.POST.getlist('selling_price[]')
        urls = request.POST.getlist('url[]')
        vats = request.POST.getlist('vat[]')
        
        def save_image_or_document(file, reference):
            allowed_extensions = ['.png', '.jpg', '.jpeg', '.gif']
            ext = os.path.splitext(file.name)[1].lower()

            if ext not in allowed_extensions:
                raise ValueError("Format de fichier non autorisé.")

            # Nom unique
            unique_name = f"{reference}_{uuid.uuid4().hex}{ext}"

            # Dossier de sauvegarde
            folder = os.path.join(settings.MEDIA_ROOT, 'img/services')
            os.makedirs(folder, exist_ok=True)

            path = os.path.join(folder, unique_name)

            # Sauvegarde du fichier
            with default_storage.open(path, 'wb+') as destination:
                for chunk in file.chunks():
                    destination.write(chunk)

            # Retourne le chemin relatif pour MEDIA_URL
            return os.path.join('img/services', unique_name)
        
        if CustomerService.objects.filter(name=name).exists():
            context['error_message'] = 'Cette désignation est déjà utilisée.'
            return render(request, 'customerservice/add_customerservice.html', context)
        
        if CustomerService.objects.filter(reference=reference).exists():
            context['error_message'] = 'Cette référence interne / UGS est déjà utilisée.'
            return render(request, 'customerservice/add_customerservice.html', context)
        
        customerservice = CustomerService.objects.create(
            name=name,
            unit=unit,
            subcategory_id=subcategory_id,
            category_id=category_id,
            description=description,
            reference=reference,
            supplier_id=supplier_id,
            image=save_image_or_document(image,reference)
        )
        
        for i in range(len(purchase_prices)):
            if selling_prices[i] and purchase_prices[i]:
                CustomerServiceAttribute.objects.create(
                    attribute_id=int(attributes[i]),
                    customerservice=customerservice,
                    selling_price=clean_decimal(selling_prices[i]),
                    purchase_price=clean_decimal(purchase_prices[i]),
                    vat=clean_decimal(clean_decimal(vats[i])),
                    url=urls[i] if urls[i] else ""
                )
        return redirect('view_customerservice')
    return render(request, 'customerservice/add_customerservice.html', context)

@permission_required('superapp.change_customerservice', raise_exception=True)
def change_customerservice(request,service_id):
    service = get_object_or_404(CustomerService, id=service_id)
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    try:
        attributes = CustomerServiceAttribute.objects.filter(customerservice=service)
        data = []  # liste vide par défaut
        for item in attributes:
            variation_id = item.attribute.variation.id
            data.append({
                'id': item.id,
                'attribute_id': item.attribute.id,
                'purchase_price': float(item.purchase_price),
                'selling_price': float(item.selling_price),
                'vat': float(item.vat),
                'url': item.url,
            })
    except CustomerServiceAttribute.DoesNotExist:
        data = []
        
    categories = Category.objects.filter(type="Service").order_by("name")
    suppliers = Supplier.objects.order_by("name")
    variations = Variation.objects.order_by("name")
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'service': service,
        'variation_id':variation_id,
        'categories':categories,
        'suppliers':suppliers,
        'variations':variations,
        'customerserviceattributes': json.dumps(data)
    }
    if request.method == 'POST':
        name = request.POST.get('name', '').strip()
        unit = request.POST.get('unit', '').strip()
        subcategory_id = request.POST.get('subcategory', '').strip()
        category_id = request.POST.get('category', '').strip()
        reference = request.POST.get('reference', '').strip()
        description = request.POST.get('description', '').strip()
        supplier_id = request.POST.get('supplier', '').strip()
        image = request.FILES.get('image')

        attributes = request.POST.getlist('attribute[]')
        purchase_prices = request.POST.getlist('purchase_price[]')
        selling_prices = request.POST.getlist('selling_price[]')
        urls = request.POST.getlist('url[]')
        vats = request.POST.getlist('vat[]')
        
        def save_image_or_document(file, reference):
            allowed_extensions = ['.png', '.jpg', '.jpeg', '.gif']
            ext = os.path.splitext(file.name)[1].lower()

            if ext not in allowed_extensions:
                raise ValueError("Format de fichier non autorisé.")

            # Nom unique
            unique_name = f"{reference}_{uuid.uuid4().hex}{ext}"

            # Dossier de sauvegarde
            folder = os.path.join(settings.MEDIA_ROOT, 'img/services')
            os.makedirs(folder, exist_ok=True)

            path = os.path.join(folder, unique_name)

            # Sauvegarde du fichier
            with default_storage.open(path, 'wb+') as destination:
                for chunk in file.chunks():
                    destination.write(chunk)

            # Retourne le chemin relatif pour MEDIA_URL
            return os.path.join('img/services', unique_name)
        
        if CustomerService.objects.filter(name=name).exclude(id=service_id).exists():
            context['error_message'] = 'Cette désignation est déjà utilisée.'
            return render(request, 'customerservice/change_customerservice.html', context)
        
        if CustomerService.objects.filter(reference=reference).exclude(id=service_id).exists():
            context['error_message'] = 'Cette référence interne / UGS est déjà utilisée.'
            return render(request, 'customerservice/change_customerservice.html', context)
            
        service.name=name
        service.unit=unit
        service.subcategory_id=subcategory_id
        service.category_id=category_id
        service.description=description
        service.reference=reference
        service.supplier_id=supplier_id
        if image:
            if service and service.image:
                old_image_path = os.path.join(settings.MEDIA_ROOT, service.image)
                if os.path.exists(old_image_path):
                    os.remove(old_image_path)
            service.image=save_image_or_document(image,reference)
        service.save()
        
        try:
            CustomerServiceAttribute.objects.filter(customerservice=service).delete()
        except CustomerServiceAttribute.DoesNotExist:
            pass
        
        for i in range(len(purchase_prices)):
            if selling_prices[i] and purchase_prices[i]:
                CustomerServiceAttribute.objects.create(
                    attribute_id=int(attributes[i]),
                    customerservice=service,
                    selling_price=clean_decimal(selling_prices[i]),
                    purchase_price=clean_decimal(purchase_prices[i]),
                    vat=clean_decimal(clean_decimal(vats[i])),
                    url=urls[i] if urls[i] else ""
                )
        return redirect('view_customerservice')
    return render(request, 'customerservice/change_customerservice.html', context)

def get_service_attribut(request,service_id):
    try:
        data = []
        attributes = CustomerServiceAttribute.objects.filter(customerservice_id=service_id)
        if attributes:
            attribute = attributes.first()
            variation = attribute.attribute.variation.name
        for item in attributes:
            data.append({
                'attribute': item.attribute.value,
                'purchase_price': item.purchase_price,
                'selling_price': item.selling_price,
                'vat': clean_decimal(clean_decimal(item.vat) * clean_decimal("100")),
                'url': item.url
            })

        return JsonResponse({"success": True, "attributes": data,"variation":variation})

    except CustomerServiceAttribute.DoesNotExist:
        return JsonResponse({"success": False, "attributes": []})

@permission_required('superapp.delete_customerservice', raise_exception=True)
def delete_customerservice(request, service_id):
    service = get_object_or_404(CustomerService, id=service_id)
    if service and service.image:
        old_image_path = os.path.join(settings.MEDIA_ROOT, service.image)
        if os.path.exists(old_image_path):
            os.remove(old_image_path)

    service.delete()
    return redirect('view_customerservice')

@permission_required('superapp.view_supplierinvoice', raise_exception=True)
def view_supplierinvoice(request):
    invoices = SupplierInvoice.objects.order_by('-id')
    data = []
    for invoice in invoices:
        items = SupplierInvoiceItem.objects.filter(invoice=invoice)
        count = items.count()
        type_label = f"Articles ({count})"

        data.append({
            'id': invoice.id,
            'invoice_number': invoice.invoice_number,
            'date': invoice.date.strftime("%d %B %Y"),
            'supplier': invoice.supplier.name,
            'is_received': "Reçu" if invoice.is_received else "Non reçu",
            'article': type_label
        })
    
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'invoices': data
    }
    return render(request, 'supplierinvoice/view_supplierinvoice.html', context)

@permission_required('superapp.add_supplierinvoice', raise_exception=True)
def add_supplierinvoice(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    suppliers = Supplier.objects.order_by("name")
    
    now = datetime.now()
    month = now.month
    year = now.strftime("%y")
    last_invoice = SupplierInvoice.objects.filter(
        invoice_number__endswith=f"/{month}/{year}"
    ).order_by('-id').first()

    if last_invoice and last_invoice.invoice_number:
        match = re.search(r'^FR(\d+)', last_invoice.invoice_number)
        if match:
            number = int(match.group(1)) + 1
        else:
            number = 1
    else:
        number = 1

    new_invoice_number = f"FR{number:03d}/{month}/{year}"
    
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'suppliers':suppliers,
        'new_invoice_number':new_invoice_number,
        'date':now
    }
    if request.method == 'POST':
        invoice_number = request.POST.get('invoice_number', '').strip()
        date = request.POST.get('date', '').strip()
        supplier_id = request.POST.get('supplier', '').strip()

        attributes = request.POST.getlist('attribute[]')
        purchase_prices = request.POST.getlist('purchase_price[]')
        selling_prices = request.POST.getlist('selling_price[]')
        products = request.POST.getlist('product[]')
        vats = request.POST.getlist('vat[]')
        quantities = request.POST.getlist('quantity[]')
        
        if SupplierInvoice.objects.filter(invoice_number=invoice_number).exists():
            context['error_message'] = 'Ce numéro de facture est déjà utilisé.'
            return render(request, 'supplierinvoice/add_supplierinvoice.html', context)
        
        invoice = SupplierInvoice.objects.create(
            invoice_number=invoice_number,
            date=date,
            supplier_id=supplier_id,
        )
        
        for i in range(len(quantities)):
            if selling_prices[i] and purchase_prices[i] and quantities[i]:
                SupplierInvoiceItem.objects.create(
                    product_id=int(products[i]),
                    attribute_id=int(attributes[i]),
                    invoice=invoice,
                    selling_price=clean_decimal(selling_prices[i]),
                    purchase_price=clean_decimal(purchase_prices[i]),
                    vat=clean_decimal(clean_decimal(vats[i])),
                    quantity=int(quantities[i])
                )
        return redirect('view_supplierinvoice')
    return render(request, 'supplierinvoice/add_supplierinvoice.html', context)

@permission_required('superapp.change_supplierinvoice', raise_exception=True)
def change_supplierinvoice(request, invoice_id):
    invoice = get_object_or_404(SupplierInvoice, id=invoice_id)
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    suppliers = Supplier.objects.order_by("name")
    try:
        items = SupplierInvoiceItem.objects.filter(invoice=invoice)
        data = []  
        for item in items:
            data.append({
                'id': item.id,
                'attribute': item.attribute.id,
                'purchase_price': float(item.purchase_price),
                'selling_price': float(item.selling_price),
                'vat': float(item.vat),
                'quantity': item.quantity
            })
    except SupplierInvoiceItem.DoesNotExist:
        data = []
        
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'invoice': invoice,
        'suppliers':suppliers,
        'items': json.dumps(data)
    }
    if request.method == 'POST':
        invoice_number = request.POST.get('invoice_number', '').strip()
        date = request.POST.get('date', '').strip()
        supplier_id = request.POST.get('supplier', '').strip()

        attributes = request.POST.getlist('attribute[]')
        purchase_prices = request.POST.getlist('purchase_price[]')
        selling_prices = request.POST.getlist('selling_price[]')
        products = request.POST.getlist('product[]')
        vats = request.POST.getlist('vat[]')
        quantities = request.POST.getlist('quantity[]')
        
        if SupplierInvoice.objects.filter(invoice_number=invoice_number).exclude(id=invoice_id).exists():
            context['error_message'] = 'Ce numéro de facture est déjà utilisé.'
            return render(request, 'supplierinvoice/change_supplierinvoice.html', context)
        
        invoice.invoice_number=invoice_number
        invoice.date=date
        invoice.supplier_id=supplier_id
        invoice.save()
        
        try:
            SupplierInvoiceItem.objects.filter(invoice=invoice).delete()
        except SupplierInvoiceItem.DoesNotExist:
            pass
        
        for i in range(len(quantities)):
            if selling_prices[i] and purchase_prices[i] and quantities[i]:
                SupplierInvoiceItem.objects.create(
                    product_id=int(products[i]),
                    attribute_id=int(attributes[i]),
                    invoice=invoice,
                    selling_price=clean_decimal(selling_prices[i]),
                    purchase_price=clean_decimal(purchase_prices[i]),
                    vat=clean_decimal(clean_decimal(vats[i])),
                    quantity=int(quantities[i])
                )
        return redirect('view_supplierinvoice')
    return render(request, 'supplierinvoice/change_supplierinvoice.html', context)

@permission_required('superapp.delete_supplierinvoice', raise_exception=True)
def delete_supplierinvoice(request, invoice_id):
    invoice = get_object_or_404(SupplierInvoice, id=invoice_id)
    invoice.delete()
    return redirect('view_supplierinvoice')

def get_product_by_supplier(request,supplier_id):
    try:
        data = []
        products = Product.objects.filter(supplier_id=supplier_id).order_by('name')
        for item in products:
            data.append({
                'id': item.id,
                'name': item.name,
            })

        return JsonResponse({"success": True, "products": data})

    except Product.DoesNotExist:
        return JsonResponse({"success": False, "products": []})

def get_product_all(request):
    try:
        data = []
        products = Product.objects.order_by('name')
        for item in products:
            data.append({
                'id': item.id,
                'name': item.name,
            })

        return JsonResponse({"success": True, "products": data})

    except Product.DoesNotExist:
        return JsonResponse({"success": False, "products": []})

def get_attribute_byt_product(request,product_id):
    try:
        data = []
        attributes = ProductAttribute.objects.filter(product_id=product_id)
        for item in attributes:
            data.append({
                'id': item.attribute.id,
                'name': item.attribute.value,
            })

        return JsonResponse({"success": True, "attributes": data})

    except ProductAttribute.DoesNotExist:
        return JsonResponse({"success": False, "attributes": []})

def get_article_invoice(request,invoice_id):
    try:
        data = []
        items = SupplierInvoiceItem.objects.filter(invoice_id=invoice_id)
        if items:
            invoice = items.first()
            invoice_number = invoice.invoice.invoice_number
        for item in items:
            data.append({
                'attribute': item.attribute.value,
                'product': item.product.name,
                'purchase_price': item.purchase_price,
                'selling_price': item.selling_price,
                'vat': item.vat,
                'quantity': item.quantity
            })

        return JsonResponse({"success": True, "attributes": data,"invoice_number":invoice_number})

    except ProductAttribute.DoesNotExist:
        return JsonResponse({"success": False, "attributes": []})
    
def info_supplier_invoice_item(request,invoice_id):
    try:
        data = []
        items = SupplierInvoiceItem.objects.filter(invoice_id=invoice_id)
        amount = 0
        is_received = False
        for item in items:
            purchase_price = clean_decimal(clean_decimal(item.purchase_price) * int(item.quantity))
            is_received = item.invoice.is_received
            data.append({
                'attribute': item.attribute.value,
                'product': item.product.name,
                'purchase_price': purchase_price,
                'quantity': item.quantity
            })
            amount+=purchase_price

        return JsonResponse({"success": True, "items": data,"is_received":is_received,"amount":amount,"invoice_id":invoice_id})

    except ProductAttribute.DoesNotExist:
        return JsonResponse({"success": False, "items": []})

def get_is_received(request, invoice_id):
    try:
        invoice = SupplierInvoice.objects.filter(id=invoice_id).first()
        if not invoice:
            return JsonResponse({"success": False, "message": "Facture introuvable."})

        invoice.is_received = True
        invoice.save()
        date = timezone.now().date()

        items = SupplierInvoiceItem.objects.filter(invoice=invoice)

        for item in items:
            # Vérifier si un stock existe déjà pour ce produit à cette date
            stock, created = Stock.objects.get_or_create(
                date=date,
                product=item.product
            )

            # Créer le StockItem lié à ce stock
            StockItem.objects.create(
                attribute=item.attribute,
                stock=stock,
                quantity=item.quantity,
                selling_price=clean_decimal(item.selling_price),
                purchase_price=clean_decimal(item.purchase_price),
                vat=clean_decimal(item.vat),
                stock_out=0,
                stock_in=item.quantity
            )

        return JsonResponse({"success": True, "message": "La facture fournisseur a été reçue."})

    except Exception as e:
        return JsonResponse({"success": False, "message": str(e)})

@permission_required('superapp.view_stock', raise_exception=True)
def view_stock(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    products = Product.objects.order_by('-id')
    for product in products:
        attributes = ProductAttribute.objects.filter(product=product)

        for attribute in attributes:
            stocks = Stock.objects.filter(product=product).order_by('date')

            for stock in stocks:
                item = (
                    StockItem.objects
                    .filter(stock=stock, attribute=attribute.attribute, quantity__gt=0)  # ✅ ici
                    .order_by("id")
                    .first()
                )

                if item:
                    attribute.purchase_price = item.purchase_price
                    attribute.selling_price = item.selling_price
                    attribute.save()
                    break
    context = {
        'first_name': first_name,
        'last_name': last_name,
    }
    return render(request, 'stock/view_stock.html', context)

def get_stock_all(request, filter_stock):
    try:
        stocks = Stock.objects.order_by('date') 
        data = []

        for stock in stocks:
            items = StockItem.objects.filter(stock=stock)
            count = items.count()

            if count == 0:
                type_label = "Simple"
            elif count == 1:
                type_label = "Simple"
            else:
                type_label = f"Variable ({count})"

            total_quantity = sum(int(item.quantity) for item in items)
            stock_alert = int(stock.product.stock_alert)

            # FILTRAGE AVANT data.append()
            if filter_stock == "available" and not (total_quantity > stock_alert):
                continue
            elif filter_stock == "low-stock" and not (total_quantity <= stock_alert and total_quantity > 0):
                continue
            elif filter_stock == "out-of-stock" and not (total_quantity == 0):
                continue
            # "all-products" = pas de filtre

            data.append({
                'id': stock.id,
                'product': stock.product.name,
                'subcategory': stock.product.subcategory.name if stock.product.subcategory else "",
                'reference': stock.product.reference,
                'stock_alert': stock_alert,
                'total_quantity': int(total_quantity),
                'type': type_label,
                'supplier': stock.product.supplier.name if stock.product.supplier else "",
                'date': stock.date.strftime('%d/%m/%Y') if hasattr(stock, 'date') else "",
            })

        return JsonResponse({"success": True, "stocks": data})

    except Stock.DoesNotExist:
        return JsonResponse({"success": False, "stocks": []})

def get_stock_article(request, stock_id):
    try:
        stock = Stock.objects.filter(id=stock_id).first()
        attributes = []
        variation = None
        items = StockItem.objects.filter(stock=stock)
        for item in items:
            variation = item.attribute.variation.name
            product=stock.product
            attribute = item.attribute
            prattr = ProductAttribute.objects.filter(product=product,attribute=attribute).first()
            attributes.append({
                "attribute": attribute.value,
                "purchase_price": item.purchase_price,
                "selling_price": item.selling_price,
                "quantity": item.quantity,
                "url": prattr.url,
            })
        return JsonResponse({"success": True, "variation": variation,"attributes":attributes})

    except Stock.DoesNotExist:
        return JsonResponse({"success": False, "variation": None,"attributes":[]})

@permission_required('superapp.view_quote', raise_exception=True)
def view_quote(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    quotes = Quote.objects.order_by('-id')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'quotes':quotes,
    }
    return render(request, 'quote/view_quote.html', context)

@permission_required('superapp.add_quote', raise_exception=True)
def add_quote(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    clients = Client.objects.order_by('contact_first_name','contact_last_name')
    
    now = datetime.now()
    month = now.month
    year = now.strftime("%y")
    last_quote = Quote.objects.filter(
        quote_number__endswith=f"/{month}/{year}"
    ).order_by('-id').first()

    if last_quote and last_quote.quote_number:
        match = re.search(r'^DV(\d+)', last_quote.quote_number)
        if match:
            number = int(match.group(1)) + 1
        else:
            number = 1
    else:
        number = 1

    # Construire le nouveau numéro
    new_quote_number = f"DV{number:03d}/{month}/{year}"
    
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'clients':clients,
        'new_quote_number': new_quote_number,
        'date':now
    }
    if request.method == 'POST':
        quote_number = request.POST.get('quote_number', '').strip()
        date = request.POST.get('date', '').strip()
        client_id = request.POST.get('client', '').strip()
        amount = clean_decimal(request.POST.get('amount', '').strip())
        payment_type = request.POST.get('payment_type', '').strip()

        attributes = request.POST.getlist('attribute[]')
        selling_prices = request.POST.getlist('selling_price[]')
        items = request.POST.getlist('item[]')
        quantities = request.POST.getlist('quantity[]')
        item_types = request.POST.getlist('item_type[]')
        
        quote = Quote.objects.create(
            quote_number=quote_number,
            date=date,
            client_id=client_id,
            amount=amount,
            payment_type=payment_type
        )
        
        for i in range(len(quantities)):
            if attributes[i] and selling_prices[i] and items[i] and quantities[i] and item_types[i]:
                if item_types[i] == "product":
                    QuoteItem.objects.create(
                        quote=quote,
                        product_id=int(items[i]),
                        attribute_id=int(attributes[i]),
                        selling_price=clean_decimal(selling_prices[i]),
                        quantity=int(quantities[i])
                    )
                elif item_types[i] == "service":
                    QuoteItem.objects.create(
                        quote=quote,
                        customerservice_id=int(items[i]),
                        attribute_id=int(attributes[i]),
                        selling_price=clean_decimal(selling_prices[i]),
                        quantity=int(quantities[i])
                    )
        return redirect('view_quote')
    return render(request, 'quote/add_quote.html', context)

@permission_required('superapp.change_quote', raise_exception=True)
def change_quote(request,quote_id):
    quote = get_object_or_404(Quote, id=quote_id)
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    clients = Client.objects.order_by('contact_first_name','contact_last_name')
    try:
        items = QuoteItem.objects.filter(quote=quote)
        data = []  
        for item in items:
            data.append({
                'id': item.product.id if item.product else (item.customerservice.id if item.customerservice else None),
                'attribute_id': item.attribute.id,
                'selling_price': float(item.selling_price),
                'quantity': item.quantity,
                'item_type': "product" if item.product else ("service" if item.customerservice else ""),
            })
    except QuoteItem.DoesNotExist:
        data = []
        
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'quote':quote,
        'clients':clients,
        'items': json.dumps(data)
    }
    if request.method == 'POST':
        quote_number = request.POST.get('quote_number', '').strip()
        date = request.POST.get('date', '').strip()
        client_id = request.POST.get('client', '').strip()
        amount = clean_decimal(request.POST.get('amount', '').strip())
        payment_type = request.POST.get('payment_type', '').strip()

        attributes = request.POST.getlist('attribute[]')
        selling_prices = request.POST.getlist('selling_price[]')
        items = request.POST.getlist('item[]')
        quantities = request.POST.getlist('quantity[]')
        item_types = request.POST.getlist('item_type[]')
        
        quote.quote_number=quote_number
        quote.date=date
        quote.client_id=client_id
        quote.amount=amount
        quote.payment_type=payment_type
        quote.save()
        
        try:
            QuoteItem.objects.filter(quote=quote).delete()
        except QuoteItem.DoesNotExist:
            pass
        
        for i in range(len(quantities)):
            if attributes[i] and selling_prices[i] and items[i] and quantities[i] and item_types[i]:
                if item_types[i] == "product":
                    QuoteItem.objects.create(
                        quote=quote,
                        product_id=int(items[i]),
                        attribute_id=int(attributes[i]),
                        selling_price=clean_decimal(selling_prices[i]),
                        quantity=int(quantities[i])
                    )
                elif item_types[i] == "service":
                    QuoteItem.objects.create(
                        quote=quote,
                        customerservice_id=int(items[i]),
                        attribute_id=int(attributes[i]),
                        selling_price=clean_decimal(selling_prices[i]),
                        quantity=int(quantities[i])
                    )
        return redirect('view_quote')
    return render(request, 'quote/change_quote.html', context)

@permission_required('superapp.delete_quote', raise_exception=True)
def delete_quote(request,quote_id):
    quote = get_object_or_404(Quote, id=quote_id)
    quote.delete()
    return redirect('view_quote')

def get_add_client(request):
    try:
        if request.method != "POST":
            return JsonResponse({"success": False, "error": "Méthode non autorisée."})

        client_type = request.POST.get('client_type', '').strip()
        contact_last_name = request.POST.get('contact_last_name', '').strip()
        contact_first_name = request.POST.get('contact_first_name', '').strip()
        phone_number = request.POST.get('phone_number', '').strip()
        email = request.POST.get('email', '').strip()
        internal_note = request.POST.get('internal_note', '').strip()

        # Adresse de facturation
        address = request.POST.get('address', '').strip()
        address_complement = request.POST.get('address_complement', '').strip()
        postal_code = request.POST.get('postal_code', '').strip()
        city = request.POST.get('city', '').strip()

        # Adresse de livraison (optionnelle)
        delivery_address = request.POST.get('delivery_address', '').strip()
        delivery_address_complement = request.POST.get('delivery_address_complement', '').strip()
        delivery_postal_code = request.POST.get('delivery_postal_code', '').strip()
        delivery_city = request.POST.get('delivery_city', '').strip()
        delivery_contact_name = request.POST.get('delivery_contact_name', '').strip()
        delivery_contact_phone = request.POST.get('delivery_contact_phone', '').strip()

        # Personne au profit de la facture
        last_name = request.POST.get('last_name', '').strip()
        first_name = request.POST.get('first_name', '').strip()

        # Vérification des champs obligatoires
        if not client_type or not contact_last_name or not contact_first_name or not phone_number or not email:
            return JsonResponse({"success": False, "error": "Les champs obligatoires sont manquants."})

        # Création du client
        client = Client.objects.create(
            client_type=client_type,
            contact_last_name=contact_last_name,
            contact_first_name=contact_first_name,
            phone_number=phone_number,
            internal_note=internal_note,
            email=email
        )

        if client_type == "Particulier":
            birth_date = request.POST.get('birth_date', '')
            id_number = request.POST.get('id_number', '')
            id_document_type = request.POST.get('id_document_type', '')
            id_document_file = request.FILES.get('id_document_file')

            # Fonction pour sauvegarder un fichier
            def save_image_or_document(file, id_number):
                allowed_extensions = ['.png', '.jpg', '.jpeg', '.gif', '.pdf']
                ext = os.path.splitext(file.name)[1].lower()
                if ext not in allowed_extensions:
                    raise ValueError("Format de fichier non autorisé.")
                unique_name = f"{id_number}_{uuid.uuid4().hex}{ext}"
                folder = os.path.join(settings.MEDIA_ROOT, 'id_documents')
                os.makedirs(folder, exist_ok=True)
                path = os.path.join(folder, unique_name)
                with default_storage.open(path, 'wb+') as destination:
                    for chunk in file.chunks():
                        destination.write(chunk)
                return os.path.join('id_documents', unique_name)

            if birth_date and id_number and id_document_type and id_document_file:
                IndividualClient.objects.create(
                    client=client,
                    birth_date=birth_date,
                    id_number=id_number,
                    id_document_type=id_document_type,
                    id_document_file=save_image_or_document(id_document_file, id_number),
                )

        elif client_type == "Professionnel":
            name = request.POST.get('name', '')
            rcs_siret = request.POST.get('rcs_siret', '')
            numero_tva = request.POST.get('numero_tva', '')
            site_web = request.POST.get('site_web', '')

            if name and rcs_siret and numero_tva:
                ClientProfessionnel.objects.create(
                    client=client,
                    raison_sociale=name,
                    rcs_siret=rcs_siret,
                    numero_tva=numero_tva,
                    site_web=site_web
                )

        # Adresse de facturation
        if address:
            Address.objects.create(
                client=client,
                address_type="Facturation",
                address_line=address,
                address_complement=address_complement or None,
                postal_code=postal_code,
                city=city,
            )

        # Adresse de livraison (optionnelle)
        if delivery_address:
            Address.objects.create(
                client=client,
                address_type="Livraison",
                address_line=delivery_address,
                address_complement=delivery_address_complement or None,
                postal_code=delivery_postal_code,
                city=delivery_city,
                delivery_contact_phone=delivery_contact_phone,
                delivery_contact_name=delivery_contact_name
            )

        # Personne au profit de la facture
        if last_name and first_name:
            InvoicePerson.objects.create(
                client=client,
                last_name=last_name,
                first_name=first_name
            )

        return JsonResponse({"success": True,"client_id":client.id})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})

def get_product_selling_price(request, product_id, attribute_id):
    try:
        item = ProductAttribute.objects.filter(
            product_id=product_id,
            attribute_id=attribute_id
        ).first()

        if not item:
            return JsonResponse({"success": False,"error": "Aucun item disponible", "selling_price": None})

        selling_price = item.selling_price

        return JsonResponse({"success": True,"selling_price": selling_price})
    
    except Exception as e:
        return JsonResponse({"success": False, "selling_price": None})

def get_verify_quantity(request, product_id, attribute_id, quantity):
    try:
        stock = Stock.objects.filter(product_id=product_id).order_by("date").first()
        
        if not stock:
            return JsonResponse({"success": False, "error": "Aucun stock trouvé"})

        item = (
            StockItem.objects
            .filter(stock=stock, attribute_id=attribute_id, quantity__gt=0)
            .order_by("id")  
            .first()
        )

        if not item:
            return JsonResponse({"success": False, "error": "Aucun item disponible"})

        if int(quantity) > int(item.quantity):  # ✅ comparaison avec la quantité dispo
            return JsonResponse({"success": False, "error": "La quantité saisie est supérieure au stock disponible"})

        return JsonResponse({"success": True, "quantity": int(quantity)})
    
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})


def info_info_quote_item(request,quote_id):
    try:
        data = []
        items = QuoteItem.objects.filter(quote_id=quote_id)
        for item in items:
            data.append({
                'reference': item.product.reference if item.product else (item.customerservice.reference if item.customerservice else None),
                'product': item.product.name if item.product else (item.customerservice.name if item.customerservice else None),
                'quantity': item.quantity
            })

        return JsonResponse({"success": True, "items": data,"quote_id":quote_id})

    except QuoteItem.DoesNotExist:
        return JsonResponse({"success": False, "items": []})
    
@permission_required('superapp.view_invoice', raise_exception=True)
def view_invoice(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    invoices = Invoice.objects.order_by('-id')
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'invoices':invoices,
    }
    return render(request, 'invoice/view_invoice.html', context)

@permission_required('superapp.add_invoice', raise_exception=True)
def add_invoice(request):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    
    now = datetime.now()
    month = now.month
    year = now.strftime("%y")
    last_invoice = Invoice.objects.filter(
        invoice_number__endswith=f"/{month}/{year}"
    ).order_by('-id').first()

    if last_invoice and last_invoice.invoice_number:
        match = re.search(r'^FA(\d+)', last_invoice.invoice_number)
        if match:
            number = int(match.group(1)) + 1
        else:
            number = 1
    else:
        number = 1

    # Construire le nouveau numéro
    new_invoice_number = f"FA{number:03d}/{month}/{year}"
    
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'new_invoice_number':new_invoice_number,
        'date':now
    }
    if request.method == 'POST':
        invoice_number = request.POST.get('invoice_number', '').strip()
        date = request.POST.get('date', '').strip()
        amount = clean_decimal(request.POST.get('amount', '0'))
        client_id = request.POST.get('client', '').strip()
        payment_type = request.POST.get('payment_type', '').strip()
        fixed_amount = clean_decimal(request.POST.get('fixed_amount', '0'))

        remaining_amount = clean_decimal(request.POST.get('remaining_amount', '0'))
        cash_type = request.POST.get('cash_type', '').strip()
        cash_amount = clean_decimal(request.POST.get('cash_amount', '0'))
        card_amount = clean_decimal(request.POST.get('card_amount', '0'))

        number_of_installment = int(request.POST.get('number_of_installment') or 0)
        installment_dates = request.POST.getlist('installment_date[]')
        calculation_methods = request.POST.getlist('calculation_method[]')
        installment_amounts = request.POST.getlist('installment_amount[]')

        attributes = request.POST.getlist('attribute[]')
        selling_prices = request.POST.getlist('selling_price[]')
        items = request.POST.getlist('item[]')
        quantities = request.POST.getlist('quantity[]')
        item_types = request.POST.getlist('item_type[]')
        
        invoice = Invoice.objects.create(
            invoice_number=invoice_number,
            date=date,
            client_id=client_id,
            amount=amount,
            payment_type=payment_type
        )
        
        if fixed_amount:
            Discount.objects.create(
                invoice=invoice,
                fixed_amount=fixed_amount
            )
            
        if payment_type == "Paiement comptant":
            if cash_type == "Espèce":
                if cash_amount != amount:
                    invoice.delete()
                    context['error_message'] = 'Le montant en espèces saisi doit être égal au montant total.'
                    return render(request, 'invoice/add_invoice.html', context)
                
                cash_payment = CashPayment.objects.create(
                    invoice=invoice,
                    cash_amount=cash_amount
                )
                
                invoice.is_paid = True
                invoice.save()
                
                Payment.objects.create(
                    cash_payment=cash_payment,
                    date=date,
                    installment_amount=cash_amount,
                    cash_type=cash_type,
                    is_paid=True
                )
                
            elif cash_type == "Carte bancaire":
                if card_amount != amount:
                    invoice.delete()
                    context['error_message'] = 'Le montant par carte bancaire saisi doit être égal au montant total.'
                    return render(request, 'invoice/add_invoice.html', context)
                
                cash_payment = CashPayment.objects.create(
                    invoice=invoice,
                    card_amount=card_amount
                )
                
                invoice.is_paid = True
                invoice.save()
                
                Payment.objects.create(
                    cash_payment=cash_payment,
                    date=date,
                    installment_amount=card_amount,
                    cash_type=cash_type,
                    is_paid=True
                )
            elif cash_type == "Espèce & CB":
                if clean_decimal(card_amount + cash_amount) != amount:
                    invoice.delete()
                    context['error_message'] = 'La somme du montant en espèces et du montant par carte bancaire doit être égale au montant total.'
                    return render(request, 'invoice/add_invoice.html', context)
                
                cash_payment = CashPayment.objects.create(
                    invoice=invoice,
                    cash_amount=cash_amount,
                    card_amount=card_amount
                )
                
                invoice.is_paid = True
                invoice.save()
                
                Payment.objects.create(
                    cash_payment=cash_payment,
                    date=date,
                    installment_amount=clean_decimal(card_amount + cash_amount),
                    cash_type=cash_type,
                    is_paid=True
                )
                
        elif payment_type == "Abonnement":
            if cash_type == "Espèce":
                if cash_amount != clean_decimal(amount / number_of_installment):
                    invoice.delete()
                    context['error_message'] = f'Le montant en espèces saisi doit être égal au montant total divisé par {number_of_installment}.'
                    return render(request, 'invoice/add_invoice.html', context)
                
                subscription = Subscription.objects.create(
                    invoice=invoice,
                    cash_amount=cash_amount,
                    number_of_installment=number_of_installment,
                    calculation_method=calculation_methods[0]
                )
                
                for i in range(len(installment_dates)):
                    if installment_dates[i] and installment_amounts[i] and calculation_methods[i]:
                        payment = Payment.objects.create(
                            subscription=subscription,
                            date=installment_dates[i],
                            installment_amount=cash_amount,
                            cash_type="-",
                        )
                        if installment_dates[i] == date:
                            payment.is_paid = True
                            payment.cash_type= cash_type
                            payment.save()
                            
            elif cash_type == "Carte bancaire":
                if card_amount != clean_decimal(amount / number_of_installment):
                    invoice.delete()
                    context['error_message'] = f'Le montant par carte bancaire saisi doit être égal au montant total divisé par {number_of_installment}..'
                    return render(request, 'invoice/add_invoice.html', context)
                
                subscription = Subscription.objects.create(
                    invoice=invoice,
                    card_amount=card_amount,
                    number_of_installment=number_of_installment,
                    calculation_method=calculation_methods[0]
                )
                
                for i in range(len(installment_dates)):
                    if installment_dates[i] and installment_amounts[i] and calculation_methods[i]:
                        payment = Payment.objects.create(
                            subscription=subscription,
                            date=installment_dates[i],
                            installment_amount=card_amount,
                            cash_type="-",
                        )
                        if installment_dates[i] == date:
                            payment.is_paid = True
                            payment.cash_type= cash_type
                            payment.save()
                            
            elif cash_type == "Espèce & CB":
                if clean_decimal(card_amount + cash_amount) != clean_decimal(amount / number_of_installment):
                    invoice.delete()
                    context['error_message'] = f'La somme du montant en espèces et du montant par carte bancaire doit être égale au montant total divisé par {number_of_installment}..'
                    return render(request, 'invoice/add_invoice.html', context)
                
                subscription = Subscription.objects.create(
                    invoice=invoice,
                    card_amount=card_amount,
                    cash_amount=cash_amount,
                    number_of_installment=number_of_installment,
                    calculation_method=calculation_methods[0]
                )
                
                for i in range(len(installment_dates)):
                    if installment_dates[i] and installment_amounts[i] and calculation_methods[i]:
                        payment = Payment.objects.create(
                            subscription=subscription,
                            date=installment_dates[i],
                            installment_amount=clean_decimal(card_amount + cash_amount),
                            cash_type="-",
                        )
                        if installment_dates[i] == date:
                            payment.is_paid = True
                            payment.cash_type= cash_type
                            payment.save()
                            
        elif payment_type == "Échéance":
            if cash_type == "Espèce":
                if clean_decimal(cash_amount + remaining_amount) != amount:
                    invoice.delete()
                    context['error_message'] = 'La somme du montant en espèces et du montant restant doit être égale au montant total.'
                    return render(request, 'invoice/add_invoice.html', context)
                
                due = Due.objects.create(
                    invoice=invoice,
                    cash_amount=cash_amount,
                    remaining_amount=remaining_amount,
                )
                Payment.objects.create(
                    due=due,
                    date=date,
                    installment_amount=cash_amount,
                    cash_type=cash_type,
                    is_paid=True
                )
                
            elif cash_type == "Carte bancaire":
                if clean_decimal(card_amount + remaining_amount) != amount:
                    invoice.delete()
                    context['error_message'] = 'La somme du montant par carte bancaire et du montant restant doit être égale au montant total.'
                    return render(request, 'invoice/add_invoice.html', context)
                
                due = Due.objects.create(
                    invoice=invoice,
                    card_amount=card_amount,
                    remaining_amount=remaining_amount,
                )
                Payment.objects.create(
                    due=due,
                    date=date,
                    installment_amount=card_amount,
                    cash_type=cash_type,
                    is_paid=True
                )
                
            elif cash_type == "Espèce & CB":
                if clean_decimal(card_amount + cash_amount + remaining_amount) != amount:
                    invoice.delete()
                    context['error_message'] = 'La somme du montant en espèces, du montant par carte bancaire et du montant restant doit être égale au montant total.'
                    return render(request, 'invoice/add_invoice.html', context)

                due = Due.objects.create(
                    invoice=invoice,
                    card_amount=card_amount,
                    cash_amount=cash_amount,
                    remaining_amount=remaining_amount,
                )
                
                Payment.objects.create(
                    due=due,
                    date=date,
                    installment_amount=clean_decimal(card_amount + cash_amount),
                    cash_type=cash_type,
                    is_paid=True
                )
        
        for i in range(len(quantities)):
            if attributes[i] and selling_prices[i] and items[i] and quantities[i] and item_types[i]:
                if item_types[i] == "product":
                    stock = Stock.objects.filter(product_id=int(items[i])).order_by("date").first()
                    item = (
                        StockItem.objects
                        .filter(stock=stock, attribute_id=int(attributes[i]), quantity__gt=0)
                        .order_by("id")  
                        .first()
                    )
                    item.stock_out = int(item.stock_out) + int(quantities[i])
                    item.quantity = int(item.stock_in) - int(item.stock_out)
                    item.save()
                    InvoiceItem.objects.create(
                        invoice=invoice,
                        product_id=int(items[i]),
                        attribute_id=int(attributes[i]),
                        selling_price=clean_decimal(selling_prices[i]),
                        quantity=int(quantities[i])
                    )
                elif item_types[i] == "service":
                    InvoiceItem.objects.create(
                        invoice=invoice,
                        customerservice_id=int(items[i]),
                        attribute_id=int(attributes[i]),
                        selling_price=clean_decimal(selling_prices[i]),
                        quantity=int(quantities[i])
                    )
        
        return redirect('view_invoice')
    return render(request, 'invoice/add_invoice.html', context)

@permission_required('superapp.change_invoice', raise_exception=True)
def change_invoice(request,invoice_id):
    current_user = request.user
    first_name = current_user.first_name.capitalize()
    last_name = current_user.last_name.capitalize()
    invoice = get_object_or_404(Invoice, id=invoice_id)
    discount = Discount.objects.filter(invoice=invoice).first()
    # valeur par défaut pour éviter UnboundLocalError
    number_of_installment = 0
    cash_amount = 0
    card_amount = 0
    remaining_amount = 0
    payment = None
    if invoice.payment_type == "Échéance":
        due = Due.objects.filter(invoice=invoice).first()
        payment = Payment.objects.filter(due=due).first()
        cash_amount = due.cash_amount if due else 0
        card_amount = due.card_amount if due else 0
        remaining_amount = due.remaining_amount if due else 0
    elif invoice.payment_type == "Paiement comptant":
        cash_payment = CashPayment.objects.filter(invoice=invoice).first()
        payment = Payment.objects.filter(cash_payment=cash_payment).first()
        cash_amount = cash_payment.cash_amount if cash_payment else 0
        card_amount = cash_payment.card_amount if cash_payment else 0
    elif invoice.payment_type == "Abonnement":
        subscription = Subscription.objects.filter(invoice=invoice).first()
        payment = Payment.objects.filter(subscription=subscription).first()
        number_of_installment = subscription.number_of_installment if subscription else 0
        cash_amount = subscription.cash_amount if subscription else 0
        card_amount = subscription.card_amount if subscription else 0
    invoiceData = {
        "id":invoice.id,
        "invoice_number":invoice.invoice_number,
        "date":invoice.date.strftime("%Y-%m-%d"),
        "payment_type":invoice.payment_type,
        "client_id":invoice.client.id,
        "amount":float(invoice.amount),
        "fixed_amount": float(discount.fixed_amount) if discount else '',
        "cash_type": payment.cash_type
    }
    clients = Client.objects.order_by('contact_first_name','contact_last_name')
    try:
        items = InvoiceItem.objects.filter(invoice=invoice)
        data = []  
        for item in items:
            data.append({
                'id': item.product.id if item.product else (item.customerservice.id if item.customerservice else None),
                'attribute_id': item.attribute.id,
                'selling_price': float(item.selling_price),
                'quantity': item.quantity,
                'item_type': "product" if item.product else ("service" if item.customerservice else ""),
            })
    except InvoiceItem.DoesNotExist:
        data = []
        
    context = {
        'first_name': first_name,
        'last_name': last_name,
        'invoice':invoiceData,
        'clients':clients,
        'items': json.dumps(data),
        'cash_amount':cash_amount,
        'card_amount':card_amount,
        'number_of_installment':number_of_installment,
        'remaining_amount':remaining_amount
    }
    if request.method == 'POST':
        invoice_number = request.POST.get('invoice_number', '').strip()
        date = request.POST.get('date', '').strip()
        amount = clean_decimal(request.POST.get('amount', '0'))
        client_id = request.POST.get('client', '').strip()
        payment_type = request.POST.get('payment_type', '').strip()
        fixed_amount = clean_decimal(request.POST.get('fixed_amount', '0'))

        remaining_amount = clean_decimal(request.POST.get('remaining_amount', '0'))
        cash_type = request.POST.get('cash_type', '').strip()
        cash_amount = clean_decimal(request.POST.get('cash_amount', '0'))
        card_amount = clean_decimal(request.POST.get('card_amount', '0'))

        number_of_installment = int(request.POST.get('number_of_installment') or 0)
        installment_dates = request.POST.getlist('installment_date[]')
        calculation_methods = request.POST.getlist('calculation_method[]')
        installment_amounts = request.POST.getlist('installment_amount[]')

        attributes = request.POST.getlist('attribute[]')
        selling_prices = request.POST.getlist('selling_price[]')
        items = request.POST.getlist('item[]')
        quantities = request.POST.getlist('quantity[]')
        item_types = request.POST.getlist('item_type[]')
        
        if fixed_amount:
            try:
                discount = Discount.objects.filter(invoice=invoice).first()
                discount.fixed_amount=fixed_amount
                discount.save()
            except Discount.DoesNotExist:
                Discount.objects.create(
                    invoice=invoice,
                    fixed_amount=fixed_amount
                )
        
        try:
            CashPayment.objects.filter(invoice=invoice).delete()
        except CashPayment.DoesNotExist:
            pass
        
        try:
            Subscription.objects.filter(invoice=invoice).delete()
        except Subscription.DoesNotExist:
            pass
        
        try:
            Due.objects.filter(invoice=invoice).delete()
        except Due.DoesNotExist:
            pass
        
        try:
            Payment.objects.filter(due=Due.objects.filter(invoice=invoice).first()).delete()
        except Payment.DoesNotExist:
            try:
                Payment.objects.filter(cash_payment=CashPayment.objects.filter(invoice=invoice).first()).delete()
            except Payment.DoesNotExist:
                try:
                    Payment.objects.filter(subscription=Subscription.objects.filter(invoice=invoice).first()).delete()
                except Payment.DoesNotExist:
                    pass
            
        if payment_type == "Paiement comptant":
            if cash_type == "Espèce":
                if cash_amount != amount:
                    context['error_message'] = 'Le montant en espèces saisi doit être égal au montant total.'
                    return render(request, 'invoice/change_invoice.html', context)
                
                cash_payment = CashPayment.objects.create(
                    invoice=invoice,
                    cash_amount=cash_amount
                )
                
                invoice.is_paid = True
                invoice.save()
                
                Payment.objects.create(
                    cash_payment=cash_payment,
                    date=date,
                    installment_amount=cash_amount,
                    cash_type=cash_type,
                    is_paid=True
                )
                
            elif cash_type == "Carte bancaire":
                if card_amount != amount:
                    context['error_message'] = 'Le montant par carte bancaire saisi doit être égal au montant total.'
                    return render(request, 'invoice/change_invoice.html', context)
                
                cash_payment = CashPayment.objects.create(
                    invoice=invoice,
                    card_amount=card_amount
                )
                
                invoice.is_paid = True
                invoice.save()
                
                Payment.objects.create(
                    cash_payment=cash_payment,
                    date=date,
                    installment_amount=card_amount,
                    cash_type=cash_type,
                    is_paid=True
                )
            elif cash_type == "Espèce & CB":
                if clean_decimal(card_amount + cash_amount) != amount:
                    context['error_message'] = 'La somme du montant en espèces et du montant par carte bancaire doit être égale au montant total.'
                    return render(request, 'invoice/change_invoice.html', context)
                
                cash_payment = CashPayment.objects.create(
                    invoice=invoice,
                    cash_amount=cash_amount,
                    card_amount=card_amount
                )
                
                invoice.is_paid = True
                invoice.save()
                
                Payment.objects.create(
                    cash_payment=cash_payment,
                    date=date,
                    installment_amount=clean_decimal(card_amount + cash_amount),
                    cash_type=cash_type,
                    is_paid=True
                )
                
        elif payment_type == "Abonnement":
            if cash_type == "Espèce":
                if cash_amount != clean_decimal(amount / number_of_installment):
                    context['error_message'] = f'Le montant en espèces saisi doit être égal au montant total divisé par {number_of_installment}.'
                    return render(request, 'invoice/change_invoice.html', context)
                
                subscription = Subscription.objects.create(
                    invoice=invoice,
                    cash_amount=cash_amount,
                    number_of_installment=number_of_installment,
                    calculation_method=calculation_methods[0]
                )
                
                for i in range(len(installment_dates)):
                    if installment_dates[i] and installment_amounts[i] and calculation_methods[i]:
                        payment = Payment.objects.create(
                            subscription=subscription,
                            date=installment_dates[i],
                            installment_amount=cash_amount,
                            cash_type="-",
                        )
                        if installment_dates[i] == date:
                            payment.is_paid = True
                            payment.cash_type= cash_type
                            payment.save()
                            
            elif cash_type == "Carte bancaire":
                if card_amount != clean_decimal(amount / number_of_installment):
                    context['error_message'] = f'Le montant par carte bancaire saisi doit être égal au montant total divisé par {number_of_installment}..'
                    return render(request, 'invoice/change_invoice.html', context)
                
                subscription = Subscription.objects.create(
                    invoice=invoice,
                    card_amount=card_amount,
                    number_of_installment=number_of_installment,
                    calculation_method=calculation_methods[0]
                )
                
                for i in range(len(installment_dates)):
                    if installment_dates[i] and installment_amounts[i] and calculation_methods[i]:
                        payment = Payment.objects.create(
                            subscription=subscription,
                            date=installment_dates[i],
                            installment_amount=card_amount,
                            cash_type="-",
                        )
                        if installment_dates[i] == date:
                            payment.is_paid = True
                            payment.cash_type= cash_type
                            payment.save()
            elif cash_type == "Espèce & CB":
                if clean_decimal(card_amount + cash_amount) != clean_decimal(amount / number_of_installment):
                    context['error_message'] = f'La somme du montant en espèces et du montant par carte bancaire doit être égale au montant total divisé par {number_of_installment}.'
                    return render(request, 'invoice/change_invoice.html', context)
                
                subscription = Subscription.objects.create(
                    invoice=invoice,
                    card_amount=card_amount,
                    cash_amount=cash_amount,
                    number_of_installment=number_of_installment,
                    calculation_method=calculation_methods[0]
                )
                
                for i in range(len(installment_dates)):
                    if installment_dates[i] and installment_amounts[i] and calculation_methods[i]:
                        payment = Payment.objects.create(
                            subscription=subscription,
                            date=installment_dates[i],
                            installment_amount=clean_decimal(card_amount + cash_amount),
                            cash_type="-",
                        )
                        if installment_dates[i] == date:
                            payment.cash_type= cash_type
                            payment.is_paid = True
                            payment.save()
                            
        elif payment_type == "Échéance":
            if cash_type == "Espèce":
                if clean_decimal(cash_amount + remaining_amount) != amount:
                    context['error_message'] = 'La somme du montant en espèces et du montant restant doit être égale au montant total.'
                    return render(request, 'invoice/change_invoice.html', context)
                
                due = Due.objects.create(
                    invoice=invoice,
                    cash_amount=cash_amount,
                    remaining_amount=remaining_amount,
                )
                
                Payment.objects.create(
                    due=due,
                    date=date,
                    installment_amount=cash_amount,
                    cash_type=cash_type,
                    is_paid=True
                )
                
            elif cash_type == "Carte bancaire":
                if clean_decimal(card_amount + remaining_amount) != amount:
                    context['error_message'] = 'La somme du montant par carte bancaire et du montant restant doit être égale au montant total.'
                    return render(request, 'invoice/change_invoice.html', context)
                
                due = Due.objects.create(
                    invoice=invoice,
                    card_amount=card_amount,
                    remaining_amount=remaining_amount,
                )
                
                Payment.objects.create(
                    due=due,
                    date=date,
                    installment_amount=card_amount,
                    cash_type=cash_type,
                    is_paid=True
                )
                
            elif cash_type == "Espèce & CB":
                if clean_decimal(card_amount + cash_amount + remaining_amount) != amount:
                    context['error_message'] = 'La somme du montant en espèces, du montant par carte bancaire et du montant restant doit être égale au montant total.'
                    return render(request, 'invoice/change_invoice.html', context)

                due = Due.objects.create(
                    invoice=invoice,
                    card_amount=card_amount,
                    cash_amount=cash_amount,
                    remaining_amount=remaining_amount,
                )
                
                Payment.objects.create(
                    due=due,
                    date=date,
                    installment_amount=clean_decimal(card_amount + cash_amount),
                    cash_type=cash_type,
                    is_paid=True
                )
        
        invoiceitems = InvoiceItem.objects.filter(invoice=invoice)
        for item in invoiceitems:
            stock = Stock.objects.filter(product=item.product).order_by("date").first()
            stockitem = (
                StockItem.objects
                .filter(stock=stock, attribute=item.attribute, quantity__gt=0)
                .order_by("id")  
                .first()
            )
            if stockitem:
                # on "annule" la sortie précédente sans jamais aller sous zéro
                stockitem.stock_out = max(0, int(stockitem.stock_out) - int(item.quantity))
                stockitem.quantity = int(stockitem.stock_in) - int(stockitem.stock_out)
                stockitem.save()
            
        try:
            invoiceItems = InvoiceItem.objects.filter(invoice=invoice)
            for item in invoiceItems:
                stock = Stock.objects.filter(product=item.product).order_by("date").first()
                if stock:
                    stockItem = (
                        StockItem.objects
                        .filter(stock=stock, attribute=item.attribute, quantity__gt=0)
                        .order_by("id")  
                        .first()
                    )
                    stockItem.stock_out = max(0, int(stockItem.stock_out) - int(item.quantity))
                    stockItem.quantity = int(stockItem.stock_in) - int(stockItem.stock_out)
                    stockItem.save()
            invoiceItems.delete()
        except InvoiceItem.DoesNotExist:
            pass
        
        invoice.invoice_number=invoice_number
        invoice.client_id=client_id
        invoice.amount=amount
        invoice.payment_type=payment_type
        invoice.save()
        
        for i in range(len(quantities)):
            if attributes[i] and selling_prices[i] and items[i] and quantities[i] and item_types[i]:
                if item_types[i] == "product":
                    stock = Stock.objects.filter(product_id=int(items[i])).order_by("date").first()
                    item = (
                        StockItem.objects
                        .filter(stock=stock, attribute_id=int(attributes[i]), quantity__gt=0)
                        .order_by("id")  
                        .first()
                    )
                    item.stock_out = int(item.stock_out) + int(quantities[i])
                    item.quantity = int(item.stock_in) - int(item.stock_out)
                    item.save()
                    InvoiceItem.objects.create(
                        invoice=invoice,
                        product_id=int(items[i]),
                        attribute_id=int(attributes[i]),
                        selling_price=clean_decimal(selling_prices[i]),
                        quantity=int(quantities[i])
                    )
                elif item_types[i] == "service":
                    InvoiceItem.objects.create(
                        invoice=invoice,
                        customerservice_id=int(items[i]),
                        attribute_id=int(attributes[i]),
                        selling_price=clean_decimal(selling_prices[i]),
                        quantity=int(quantities[i])
                    )
        
        
        return redirect('view_invoice')
        
    return render(request, 'invoice/change_invoice.html', context)

@permission_required('superapp.delete_invoice', raise_exception=True)
def delete_invoice(request,invoice_id):
    invoice = get_object_or_404(Invoice, id=invoice_id)
    invoice.delete()
    return redirect('view_invoice')

def get_price_product(request, product_id, attribute_id):
    try:
        attribute = ProductAttribute.objects.filter(product_id=product_id,attribute_id=attribute_id).first()
        purchase_price = attribute.purchase_price or float(0)
        selling_price = attribute.selling_price or float(0)

        return JsonResponse({"success": True, "selling_price": float(selling_price), "purchase_price": float(purchase_price)})
    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})

def get_client_all(request):
    try:
        data = []
        clients = Client.objects.order_by('contact_first_name','contact_last_name')
        for client in clients:
            data.append({
                'id': client.id,
                'contact_first_name': client.contact_first_name,
                'contact_last_name': client.contact_last_name,
            })

        return JsonResponse({"success": True, "clients": data})

    except Client.DoesNotExist:
        return JsonResponse({"success": False, "clients": []})
    
def get_products_services_all(request):
    try:
        data = []

        # Récupération des produits
        products = Product.objects.order_by('name')
        for item in products:
            data.append({
                'id': item.id,
                'name': item.name,
                'item_type': 'product'
            })

        # Récupération des services
        services = CustomerService.objects.order_by('name')
        for item in services:
            data.append({
                'id': item.id,
                'name': item.name,
                'item_type': 'service'
            })

        return JsonResponse({"success": True, "items": data})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})

def get_attribute_by_product_or_service(request, item_id, item_type):
    try:
        data = []

        if item_type == 'service':
            attributes = CustomerServiceAttribute.objects.filter(customerservice_id=item_id)
        elif item_type == 'product':
            attributes = ProductAttribute.objects.filter(product_id=item_id)
        else:
            return JsonResponse({"success": False, "error": "Type invalide"})

        for item in attributes:
            data.append({
                'id': item.attribute.id,
                'name': item.attribute.value,
            })

        return JsonResponse({"success": True, "attributes": data})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})

def get_product_or_service_selling_price(request, item_id, attribute_id, item_type):
    try:
        if item_type == 'service':
            item = CustomerServiceAttribute.objects.filter(
                customerservice_id=item_id,
                attribute_id=attribute_id
            ).first()
        elif item_type == 'product':
            item = ProductAttribute.objects.filter(
                product_id=item_id,
                attribute_id=attribute_id
            ).first()
        else:
            return JsonResponse({"success": False, "error": "Type invalide"})

        if not item:
            return JsonResponse({"success": False, "error": "Aucun élément trouvé", "selling_price": None})

        return JsonResponse({"success": True, "selling_price": item.selling_price})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e), "selling_price": None})

def get_verify_product_or_service_quantity(request, item_id, attribute_id, quantity, item_type):
    try:
        quantity = int(quantity)  # ✅ conversion dès le début

        if item_type == 'service':
            # Les services n'ont pas de stock à vérifier
            return JsonResponse({"success": True, "quantity": quantity})

        elif item_type == 'product':
            stock = Stock.objects.filter(product_id=item_id).order_by("date").first()
            if not stock:
                return JsonResponse({"success": False, "error": "Aucun stock trouvé"})

            item = (
                StockItem.objects
                .filter(stock=stock, attribute_id=attribute_id, quantity__gt=0)
                .order_by("id")
                .first()
            )

            if not item:
                return JsonResponse({"success": False, "error": "Aucun item disponible"})

            if quantity > int(item.quantity):
                return JsonResponse({
                    "success": False,
                    "error": "La quantité saisie est supérieure au stock disponible",
                    "quantity_disponible": int(item.quantity)
                })

        else:
            return JsonResponse({"success": False, "error": "Type invalide"})

        return JsonResponse({"success": True, "quantity": quantity})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})

def get_total_amount_items(request, quote_id):
    try:
        total = QuoteItem.objects.filter(quote_id=quote_id).aggregate(
            total_amount=Sum(
                F('quantity') * F('selling_price'),
                output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )["total_amount"] or Decimal("0.00")

        return JsonResponse({"success": True, "total": str(total)})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})

def open_confirm_swal(request, quote_id):
    try:
        if request.method != "POST":
            return JsonResponse({"success": False, "error": "Méthode non autorisée"}, status=405)

        # Récupérer le body JSON
        data = json.loads(request.body.decode("utf-8"))
        amount = data.get("amount")
        payment_type = data.get("payment_type")
        cash_type = data.get("cash_type")

        if not amount or not payment_type or not cash_type:
            return JsonResponse({"success": False, "error": "Données manquantes."}, status=400)

        date = datetime.now()
        month = date.month
        year = date.strftime("%y")

        last_invoice = Invoice.objects.filter(
            invoice_number__endswith=f"/{month}/{year}"
        ).order_by('-id').first()

        if last_invoice and last_invoice.invoice_number:
            match = re.search(r'^FA(\d+)', last_invoice.invoice_number)
            number = int(match.group(1)) + 1 if match else 1
        else:
            number = 1

        new_invoice_number = f"FA{number:03d}/{month}/{year}"

        # Récupérer le devis
        quote = Quote.objects.get(id=quote_id)
        itemsQuote = QuoteItem.objects.filter(quote=quote)

        # Créer facture
        invoice = Invoice.objects.create(
            invoice_number=new_invoice_number,
            date=date,
            client=quote.client,
            amount=clean_decimal(amount),
            payment_type=payment_type,
        )

        # Copier les items
        for item in itemsQuote:
            stock = Stock.objects.filter(product=item.product).order_by("date").first()
            if stock:
                item_stock = (
                    StockItem.objects
                    .filter(stock=stock, attribute=item.attribute, quantity__gt=0)
                    .order_by("id")
                    .first()
                )
                item_stock.stock_out = int(item_stock.stock_out) + int(item.quantity)
                item_stock.quantity = int(item_stock.stock_in) - int(item_stock.stock_out)
                item_stock.save()
                
            InvoiceItem.objects.create(
                invoice=invoice,
                product=item.product,
                customerservice=item.customerservice,
                attribute=item.attribute,
                quantity=item.quantity,
                selling_price=item.selling_price,
            )

        # Paiement
        if cash_type == "Espèce":
            cash_payment = CashPayment.objects.create(invoice=invoice, cash_amount=amount)
        elif cash_type == "Carte bancaire":
            cash_payment = CashPayment.objects.create(invoice=invoice, card_amount=amount)
        else:
            return JsonResponse({"success": False, "error": "Type de paiement invalide."})

        invoice.is_paid = True
        invoice.save()

        Payment.objects.create(
            cash_payment=cash_payment,
            date=date,
            installment_amount=clean_decimal(amount),
            cash_type=cash_type,
            is_paid=True
        )
        quote.delete()
        return JsonResponse({"success": True, "invoice_number": new_invoice_number})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})

def open_cash_card_swal(request, quote_id):
    try:
        if request.method != "POST":
            return JsonResponse({"success": False, "error": "Méthode non autorisée"}, status=405)

        # Récupérer le body JSON
        data = json.loads(request.body.decode("utf-8"))
        amount = data.get("amount")
        payment_type = data.get("payment_type")
        cash_type = data.get("cash_type")
        cash_amount = data.get("cash_amount")
        card_amount = data.get("card_amount")

        if not amount or not payment_type or not cash_type or not cash_amount or not card_amount:
            return JsonResponse({"success": False, "error": "Données manquantes."}, status=400)
        
        if clean_decimal(clean_decimal(card_amount) + clean_decimal(cash_amount)) != clean_decimal(amount):
            return JsonResponse({"success": False, "error": "La somme du montant par carte bancaire et du montant restant doit être égale au montant total."}, status=400)
        
        date = datetime.now()
        month = date.month
        year = date.strftime("%y")

        last_invoice = Invoice.objects.filter(
            invoice_number__endswith=f"/{month}/{year}"
        ).order_by('-id').first()

        if last_invoice and last_invoice.invoice_number:
            match = re.search(r'^FA(\d+)', last_invoice.invoice_number)
            number = int(match.group(1)) + 1 if match else 1
        else:
            number = 1

        new_invoice_number = f"FA{number:03d}/{month}/{year}"

        # Récupérer le devis
        quote = Quote.objects.get(id=quote_id)
        itemsQuote = QuoteItem.objects.filter(quote=quote)

        # Créer facture
        invoice = Invoice.objects.create(
            invoice_number=new_invoice_number,
            date=date,
            client=quote.client,
            amount=clean_decimal(amount),
            payment_type=payment_type,
        )

        # Copier les items
        for item in itemsQuote:
            stock = Stock.objects.filter(product=item.product).order_by("date").first()
            if stock:
                item_stock = (
                    StockItem.objects
                    .filter(stock=stock, attribute=item.attribute, quantity__gt=0)
                    .order_by("id")
                    .first()
                )
                item_stock.stock_out = int(item_stock.stock_out) + int(item.quantity)
                item_stock.quantity = int(item_stock.stock_in) - int(item_stock.stock_out)
                item_stock.save()
            
            InvoiceItem.objects.create(
                invoice=invoice,
                product=item.product,
                customerservice=item.customerservice,
                attribute=item.attribute,
                quantity=item.quantity,
                selling_price=item.selling_price,
            )

        # Paiement
        if cash_type == "Espèce & CB":
            cash_payment = CashPayment.objects.create(invoice=invoice, cash_amount=clean_decimal(cash_amount),card_amount=clean_decimal(card_amount))
        else:
            return JsonResponse({"success": False, "error": "Type de paiement invalide."})

        invoice.is_paid = True
        invoice.save()

        Payment.objects.create(
            cash_payment=cash_payment,
            date=date,
            installment_amount=amount,
            cash_type=cash_type,
            is_paid=True
        )
        quote.delete()
        return JsonResponse({"success": True, "invoice_number": new_invoice_number})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})
    

def open_installment_payment_swal(request, quote_id):
    try:
        if request.method != "POST":
            return JsonResponse({"success": False, "error": "Méthode non autorisée"}, status=405)

        # Récupérer le body JSON
        data = json.loads(request.body.decode("utf-8"))
        amount = data.get("amount")
        payment_type = data.get("payment_type")
        cash_type = data.get("cash_type")

        if not cash_type or not amount or not payment_type:
            return JsonResponse({"success": False, "error": "Données manquantes."}, status=400)
        
        if payment_type == "Abonnement":
            number_of_installment = data.get("number_of_installment")
            calculation_method = data.get("calculation_method")
            if cash_type in ["Espèce","Carte bancaire"]:
                amount_today = data.get("amount_today")
                if not amount_today:
                    return JsonResponse({"success": False, "error": "Le montant à payer aujourd’hui est obligatoir."}, status=400)
                if clean_decimal(amount_today) != clean_decimal(amount) / int(number_of_installment):
                    return JsonResponse({"success": False, "error": f'Le montant payer doit être égal au montant total divisé par {number_of_installment}.'}, status=400)
                
            elif cash_type == "Espèce & CB":
                card_amount = data.get("card_amount")
                cash_amount = data.get("cash_amount")
                if not card_amount:
                    return JsonResponse({"success": False, "error": "Le montant par carte bancaire est obligatoir."}, status=400)
                if not cash_amount:
                    return JsonResponse({"success": False, "error": "Le montant en espèces  est obligatoir."}, status=400)
                if clean_decimal(clean_decimal(card_amount) + clean_decimal(cash_amount)) != clean_decimal(clean_decimal(amount) / int(number_of_installment)):
                    return JsonResponse({"success": False, "error": f'La somme du montant en espèces et du montant par carte bancaire doit être égale au montant total divisé par {number_of_installment}.'}, status=400)
                
        elif payment_type == "Échéance":
            if cash_type in ["Espèce","Carte bancaire"]:
                amount_today = data.get("amount_today")
                if not amount_today:
                    return JsonResponse({"success": False, "error": "Le montant à payer aujourd’hui est obligatoir."}, status=400)
            elif cash_type == "Espèce & CB":
                card_amount = data.get("card_amount")
                cash_amount = data.get("cash_amount")
                if not card_amount:
                    return JsonResponse({"success": False, "error": "Le montant par carte bancaire est obligatoir."}, status=400)
                if not cash_amount:
                    return JsonResponse({"success": False, "error": "Le montant en espèces  est obligatoir."}, status=400)
                
        date = datetime.now()
        month = date.month
        year = date.strftime("%y")

        last_invoice = Invoice.objects.filter(
            invoice_number__endswith=f"/{month}/{year}"
        ).order_by('-id').first()

        if last_invoice and last_invoice.invoice_number:
            match = re.search(r'^FA(\d+)', last_invoice.invoice_number)
            number = int(match.group(1)) + 1 if match else 1
        else:
            number = 1

        new_invoice_number = f"FA{number:03d}/{month}/{year}"

        # Récupérer le devis
        quote = Quote.objects.get(id=quote_id)
        itemsQuote = QuoteItem.objects.filter(quote=quote)

        # Créer facture
        invoice = Invoice.objects.create(
            invoice_number=new_invoice_number,
            date=date,
            client=quote.client,
            amount=clean_decimal(amount),
            payment_type=payment_type,
        )

        # Copier les items
        for item in itemsQuote:
            stock = Stock.objects.filter(product=item.product).order_by("date").first()
            if stock:
                item_stock = (
                    StockItem.objects
                    .filter(stock=stock, attribute=item.attribute, quantity__gt=0)
                    .order_by("id")
                    .first()
                )
                item_stock.stock_out = int(item_stock.stock_out) + int(item.quantity)
                item_stock.quantity = int(item_stock.stock_in) - int(item_stock.stock_out)
                item_stock.save()
                
            InvoiceItem.objects.create(
                invoice=invoice,
                product=item.product,
                customerservice=item.customerservice,
                attribute=item.attribute,
                quantity=item.quantity,
                selling_price=item.selling_price,
            )

        if payment_type == "Abonnement":
            if cash_type == "Espèce":
                subscription = Subscription.objects.create(
                    invoice=invoice,
                    cash_amount=clean_decimal(amount_today),
                    number_of_installment=number_of_installment,
                    calculation_method=calculation_method
                )
                start_date = datetime.now().date()
                for i in range(int(number_of_installment)):
                    installment_date = start_date + timedelta(days=30 * i)
                    payment = Payment.objects.create(
                        subscription=subscription,
                        date=installment_date,
                        installment_amount=clean_decimal(amount_today),
                        cash_type="-",
                    )
                    if i == 0:
                        payment.is_paid = True
                        payment.cash_type=cash_type
                        payment.save()
                
            elif cash_type == "Carte bancaire":
                subscription = Subscription.objects.create(
                    invoice=invoice,
                    card_amount=clean_decimal(amount_today),
                    number_of_installment=number_of_installment,
                    calculation_method=calculation_method
                )
                start_date = datetime.now().date()
                for i in range(int(number_of_installment)):
                    installment_date = start_date + timedelta(days=30 * i)
                    payment = Payment.objects.create(
                        subscription=subscription,
                        date=installment_date,
                        installment_amount=clean_decimal(amount_today),
                        cash_type="-",
                    )
                    if i == 0:
                        payment.is_paid = True
                        payment.cash_type=cash_type
                        payment.save()
                
            elif cash_type == "Espèce & CB":
                subscription = Subscription.objects.create(
                    invoice=invoice,
                    card_amount=clean_decimal(card_amount),
                    cash_amount=clean_decimal(cash_amount),
                    number_of_installment=number_of_installment,
                    calculation_method=calculation_method
                )
                start_date = datetime.now().date()
                for i in range(int(number_of_installment)):
                    installment_date = start_date + timedelta(days=30 * i)
                    payment = Payment.objects.create(
                        subscription=subscription,
                        date=installment_date,
                        installment_amount=clean_decimal(clean_decimal(card_amount) + clean_decimal(cash_amount)),
                        cash_type="-",
                    )
                    if i == 0:
                        payment.is_paid = True
                        payment.cash_type=cash_type
                        payment.save()
                
        elif payment_type == "Échéance":
            start_date = datetime.now().date()
            if cash_type == "Espèce":
                due = Due.objects.create(
                    invoice=invoice,
                    cash_amount=clean_decimal(amount_today),
                    remaining_amount=clean_decimal(amount_today) - clean_decimal(amount),
                )
                Payment.objects.create(
                    due=due,
                    date=start_date,
                    installment_amount=clean_decimal(amount_today),
                    cash_type=cash_type,
                    is_paid=True
                )
                
            elif cash_type == "Carte bancaire":
                due = Due.objects.create(
                    invoice=invoice,
                    card_amount=clean_decimal(amount_today),
                    remaining_amount=clean_decimal(amount_today) - clean_decimal(amount),
                )
                
                Payment.objects.create(
                    due=due,
                    date=start_date,
                    installment_amount=clean_decimal(amount_today),
                    cash_type=cash_type,
                    is_paid=True
                )
            elif cash_type == "Espèce & CB":
                due = Due.objects.create(
                    invoice=invoice,
                    card_amount=clean_decimal(card_amount),
                    cash_amount=clean_decimal(cash_amount),
                    remaining_amount=clean_decimal(card_amount) + clean_decimal(cash_amount) - clean_decimal(amount),
                )
                Payment.objects.create(
                    due=due,
                    date=date,
                    installment_amount=clean_decimal(card_amount) + clean_decimal(cash_amount),
                    cash_type=cash_type,
                    is_paid=True
                )
        quote.delete()
        return JsonResponse({"success": True, "invoice_number": new_invoice_number})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})

def info_invoice_item(request, invoice_id):
    try:
        data = []
        dataPayment = []

        items = InvoiceItem.objects.filter(invoice_id=invoice_id)
        invoice = Invoice.objects.filter(id=invoice_id).first()

        is_paid = invoice.is_paid if invoice else False
        payment_type = invoice.payment_type
        # Trouver le paiement (Subscription ou Due)
        itemPayment = None
        if Subscription.objects.filter(invoice_id=invoice_id).exists():
            itemPayment = Subscription.objects.filter(invoice_id=invoice_id).first()
            payments = Payment.objects.filter(subscription=itemPayment)
        elif Due.objects.filter(invoice_id=invoice_id).exists():
            itemPayment = Due.objects.filter(invoice_id=invoice_id).first()
            payments = Payment.objects.filter(due=itemPayment)
        else:
            payments = Payment.objects.none()

        total_amount = 0.0
        for item in items:
            amount = float(item.selling_price) * int(item.quantity)
            total_amount += amount

            data.append({
                'reference': (
                    item.product.reference if item.product 
                    else item.customerservice.reference if item.customerservice 
                    else None
                ),
                'product': (
                    item.product.name if item.product 
                    else item.customerservice.name if item.customerservice 
                    else None
                ),
                'quantity': item.quantity,
                'amount': round(amount, 2)
            })

        for payment in payments:
            dataPayment.append({
                'installment_amount': float(payment.installment_amount),
                'cash_type': payment.cash_type,
                'is_paid': payment.is_paid,
                'installment_date': payment.date.strftime("%Y-%m-%d")
            })

        return JsonResponse({
            "success": True,
            "items": data,
            "invoice_id": invoice_id,
            "total_amount": round(total_amount, 2),
            "is_paid": is_paid,
            "installments": dataPayment,
            "payment_type": payment_type
        })

    except Exception as e:
        return JsonResponse({
            "success": False,
            "error": str(e),
            "items": [],
            "total_amount": 0,
            "is_paid": False,
            "installments": [],
            "payment_type": None
        })
        
def add_payment(request, invoice_id):
    try:
        if request.method != "POST":
            return JsonResponse({"success": False, "error": "Méthode non autorisée"}, status=405)

        # Lecture du corps JSON
        data = json.loads(request.body.decode("utf-8"))
        cash_type = data.get("cash_type")
        date = datetime.now()

        if not cash_type:
            return JsonResponse({"success": False, "error": "Type de paiement manquant."}, status=400)

        # Initialisation des montants
        cash_amount = clean_decimal(data.get("cash_amount", 0))
        card_amount = clean_decimal(data.get("card_amount", 0))
        installment_amount = Decimal("0.00")

        # Détermination du montant total et validation
        if cash_type == "Espèce":
            if cash_amount <= 0:
                return JsonResponse({"success": False, "error": "Montant en espèce invalide."}, status=400)
            installment_amount = cash_amount

        elif cash_type == "Carte bancaire":
            if card_amount <= 0:
                return JsonResponse({"success": False, "error": "Montant par carte invalide."}, status=400)
            installment_amount = card_amount

        elif cash_type == "Espèce & CB":
            if cash_amount <= 0 or card_amount <= 0:
                return JsonResponse({"success": False, "error": "Montants espèces et carte requis."}, status=400)
            installment_amount = cash_amount + card_amount

        else:
            return JsonResponse({"success": False, "error": "Type de paiement inconnu."}, status=400)

        # Vérifie la facture
        invoice = Invoice.objects.filter(id=invoice_id).first()
        if not invoice:
            return JsonResponse({"success": False, "error": "Facture introuvable."}, status=404)

        payment_type = invoice.payment_type
        amount_total = Decimal("0.00")

        # === Gestion des paiements d'Abonnement ===
        if payment_type == "Abonnement":
            subscription = Subscription.objects.filter(invoice_id=invoice_id).first()
            if not subscription:
                return JsonResponse({"success": False, "error": "Abonnement introuvable."}, status=404)

            payment = Payment.objects.filter(subscription=subscription, is_paid=False).order_by("date").first()
            if not payment:
                return JsonResponse({"success": False, "error": "Aucun paiement en attente."}, status=404)

            # Mise à jour du paiement
            payment.is_paid = True
            payment.installment_amount = installment_amount
            payment.cash_type = cash_type
            payment.save()

            # Mise à jour des montants d’abonnement
            subscription.cash_amount += cash_amount
            subscription.card_amount += card_amount
            subscription.save()

            # Calcul du total payé
            amount_total = Payment.objects.filter(subscription=subscription, is_paid=True).aggregate(
                total=Sum(F('installment_amount'), output_field=DecimalField(max_digits=14, decimal_places=2))
            )["total"] or Decimal("0.00")

        # === Gestion des paiements à Échéance ===
        elif payment_type == "Échéance":
            due = Due.objects.filter(invoice_id=invoice_id).first()
            if not due:
                return JsonResponse({"success": False, "error": "Échéance introuvable."}, status=404)

            Payment.objects.create(
                date=date,
                due=due,
                is_paid=True,
                installment_amount=installment_amount,
                cash_type=cash_type
            )

            due.cash_amount += cash_amount
            due.card_amount += card_amount
            due.save()

            amount_total = Payment.objects.filter(due=due, is_paid=True).aggregate(
                total=Sum(F('installment_amount'), output_field=DecimalField(max_digits=14, decimal_places=2))
            )["total"] or Decimal("0.00")

        else:
            return JsonResponse({"success": False, "error": "Type de paiement non pris en charge."}, status=400)

        # Vérifie si la facture est totalement payée
        if clean_decimal(amount_total) >= clean_decimal(invoice.amount):
            invoice.is_paid = True
            invoice.save()

        return JsonResponse({"success": True})

    except Exception as e:
        return JsonResponse({"success": False, "error": str(e)})