from django.db import models
from django.contrib.auth.models import User

class Companysettings(models.Model):
    pass

class Client(models.Model):
    client_type = models.CharField(max_length=20)
    contact_last_name = models.CharField(max_length=150)
    contact_first_name = models.CharField(max_length=150)
    phone_number = models.CharField(max_length=20)
    email = models.EmailField(blank=True, null=True)
    internal_note = models.TextField(blank=True, null=True)

class IndividualClient(models.Model):
    client = models.OneToOneField(Client, on_delete=models.CASCADE)
    birth_date = models.DateField(blank=True, null=True)
    id_number = models.CharField(max_length=50, blank=True, null=True)
    id_document_type = models.CharField(max_length=20, blank=True, null=True)
    id_document_file = models.CharField(max_length=255,blank=True, null=True)

class ClientProfessionnel(models.Model):
    client = models.OneToOneField(Client, on_delete=models.CASCADE)
    raison_sociale = models.CharField(max_length=255)
    rcs_siret = models.CharField(max_length=50)
    numero_tva = models.CharField(max_length=50, blank=True, null=True)
    site_web = models.URLField(blank=True, null=True)

class Address(models.Model):
    client = models.ForeignKey(Client, on_delete=models.CASCADE)
    address_type = models.CharField(max_length=20)
    delivery_contact_name = models.CharField(max_length=255, blank=True, null=True)
    delivery_contact_phone = models.CharField(max_length=20, blank=True, null=True)
    address_line = models.CharField(max_length=255)
    address_complement = models.CharField(max_length=255, blank=True, null=True)
    postal_code = models.CharField(max_length=20)
    city = models.CharField(max_length=150)

class InvoicePerson(models.Model):
    client = models.ForeignKey(Client, on_delete=models.CASCADE)
    last_name = models.CharField(max_length=150)
    first_name = models.CharField(max_length=150)

class Company(models.Model):
    image = models.CharField(max_length=255, blank=True, null=True)
    name = models.CharField(max_length=255)
    rcs_siret = models.CharField(max_length=100, blank=True, null=True)
    vat_number = models.CharField(max_length=50, blank=True, null=True)
    phone = models.CharField(max_length=50, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    website = models.URLField(blank=True, null=True)
    website2 = models.URLField(blank=True, null=True)
    address = models.CharField(max_length=255, blank=True, null=True)
    address_complement = models.CharField(max_length=255, blank=True, null=True)
    postal_code = models.CharField(max_length=20, blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    country = models.CharField(max_length=100, blank=True, null=True)
    iban = models.CharField(max_length=34, blank=True, null=True)
    bic = models.CharField(max_length=11, blank=True, null=True)

class Variation(models.Model):
    name = models.CharField(max_length=100)
    display_mode = models.CharField(max_length=30)

class Attribute(models.Model):
    variation = models.ForeignKey(Variation, on_delete=models.CASCADE)
    value = models.CharField(max_length=255)
    
class SalesPos(models.Model):
    pass

class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    role = models.CharField(max_length=20)
    
class Category(models.Model):
    icon = models.CharField(max_length=255)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    type = models.CharField(max_length=15)

class SubCategory(models.Model):
    name = models.CharField(max_length=255)
    category = models.ForeignKey(Category, on_delete=models.CASCADE)
    description = models.TextField(blank=True, null=True)

class Supplier(models.Model):
    supplier_number = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=255)
    rcs_siret = models.CharField(max_length=100)
    vat_number = models.CharField(max_length=100, blank=True, null=True)
    contact_person = models.CharField(max_length=255, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    website = models.URLField(blank=True, null=True)
    rib_iban = models.CharField(max_length=50, blank=True, null=True)
    internal_client_note = models.TextField(blank=True, null=True)

class Product(models.Model):
    name = models.CharField(max_length=255)
    unit = models.CharField(max_length=10)
    subcategory = models.ForeignKey(SubCategory, on_delete=models.CASCADE)
    category = models.ForeignKey(Category, on_delete=models.CASCADE)
    image = models.CharField(max_length=255, blank=True, null=True)
    stock_alert = models.PositiveIntegerField()
    reference = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True, null=True)
    supplier = models.ForeignKey(Supplier, on_delete=models.CASCADE, blank=True, null=True)

class ProductAttribute(models.Model):
    attribute = models.ForeignKey(Attribute, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    barcode = models.CharField(max_length=100, unique=True)
    purchase_price = models.DecimalField(max_digits=14, decimal_places=2,default=0)
    selling_price = models.DecimalField(max_digits=14, decimal_places=2,default=0)
    url = models.URLField()

class SupplierAddress(models.Model):
    supplier = models.ForeignKey(Supplier, on_delete=models.CASCADE)
    address_type = models.CharField(max_length=20)
    address = models.CharField(max_length=255)
    address_complement = models.CharField(max_length=255, blank=True, null=True)
    postal_code = models.CharField(max_length=20)
    city = models.CharField(max_length=100)

class SupplierInvoice(models.Model):
    supplier = models.ForeignKey(Supplier, on_delete=models.CASCADE)
    invoice_number = models.CharField(max_length=50, unique=True)
    date = models.DateField()
    is_received = models.BooleanField(default=False)

class SupplierInvoiceItem(models.Model):
    invoice = models.ForeignKey(SupplierInvoice, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    attribute = models.ForeignKey(Attribute, on_delete=models.CASCADE, blank=True, null=True)
    quantity = models.PositiveIntegerField()
    purchase_price = models.DecimalField(max_digits=14, decimal_places=2)
    selling_price = models.DecimalField(max_digits=14, decimal_places=2)
    vat = models.DecimalField(max_digits=5, decimal_places=2, default=0)

class Stock(models.Model):
    date = models.DateField()
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    
class StockItem(models.Model):
    stock = models.ForeignKey(Stock, on_delete=models.CASCADE)
    attribute = models.ForeignKey(Attribute, on_delete=models.CASCADE, blank=True, null=True)
    quantity = models.PositiveIntegerField()
    purchase_price = models.DecimalField(max_digits=14, decimal_places=2)
    selling_price = models.DecimalField(max_digits=14, decimal_places=2)
    vat = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    stock_in = models.PositiveIntegerField()
    stock_out = models.PositiveIntegerField()

class CustomerService(models.Model):
    name = models.CharField(max_length=255)
    unit = models.CharField(max_length=10)
    subcategory = models.ForeignKey(SubCategory, on_delete=models.CASCADE)
    category = models.ForeignKey(Category, on_delete=models.CASCADE)
    image = models.CharField(max_length=255, blank=True, null=True)
    reference = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True, null=True)
    supplier = models.ForeignKey(Supplier, on_delete=models.CASCADE)

class CustomerServiceAttribute(models.Model):
    attribute = models.ForeignKey(Attribute, on_delete=models.CASCADE)
    customerservice = models.ForeignKey(CustomerService, on_delete=models.CASCADE)
    purchase_price = models.DecimalField(max_digits=14, decimal_places=2)
    selling_price = models.DecimalField(max_digits=14, decimal_places=2)
    vat = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    url = models.URLField()


class Quote(models.Model):
    quote_number = models.CharField(max_length=50, unique=True)
    date = models.DateField()
    client = models.OneToOneField(Client, on_delete=models.CASCADE)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    payment_type = models.CharField(max_length=20)

class QuoteItem(models.Model):
    quote = models.ForeignKey(Quote, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, blank=True, null=True)
    customerservice = models.ForeignKey(CustomerService, on_delete=models.CASCADE, blank=True, null=True)
    attribute = models.ForeignKey(Attribute, on_delete=models.CASCADE, blank=True, null=True)
    quantity = models.PositiveIntegerField()
    selling_price = models.DecimalField(max_digits=14, decimal_places=2)

class Invoice(models.Model):
    invoice_number = models.CharField(max_length=50, unique=True)
    date = models.DateField()
    client = models.ForeignKey(Client, on_delete=models.CASCADE)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    payment_type = models.CharField(max_length=20)
    is_paid = models.BooleanField(default=False)  # Indicates if payment is complete

class InvoiceItem(models.Model):
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, blank=True, null=True)
    customerservice = models.ForeignKey(CustomerService, on_delete=models.CASCADE, blank=True, null=True)
    attribute = models.ForeignKey(Attribute, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField()
    selling_price = models.DecimalField(max_digits=14, decimal_places=2)

class CashPayment(models.Model): 
    invoice = models.OneToOneField(Invoice, on_delete=models.CASCADE)
    cash_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    card_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)


class Discount(models.Model):  
    invoice = models.OneToOneField(Invoice, on_delete=models.CASCADE)
    fixed_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    percentage_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)

class Subscription(models.Model):  
    invoice = models.OneToOneField(Invoice, on_delete=models.CASCADE)
    calculation_method = models.CharField(max_length=50)
    number_of_installment = models.PositiveIntegerField(default=1)
    cash_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    card_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)

class Due(models.Model):  # Echeance
    invoice = models.OneToOneField(Invoice, on_delete=models.CASCADE)
    remaining_amount = models.DecimalField(max_digits=14, decimal_places=2)
    cash_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    card_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)

class Payment(models.Model):
    subscription = models.ForeignKey(Subscription, on_delete=models.CASCADE, blank=True, null=True)
    due = models.ForeignKey(Due, on_delete=models.CASCADE, blank=True, null=True)
    cash_payment = models.ForeignKey(CashPayment, on_delete=models.CASCADE, blank=True, null=True)
    date = models.DateField()
    installment_amount = models.DecimalField(max_digits=14, decimal_places=2)
    cash_type = models.CharField(max_length=20)
    is_paid = models.BooleanField(default=False)
    