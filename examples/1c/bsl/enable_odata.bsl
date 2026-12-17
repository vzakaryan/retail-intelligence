// Paste into an external data processor managed form module.
// Assign the form's OnCreateAtServer event to this procedure.
// Run once in the LOCAL RetailTest infobase with administrator rights.
&AtServer
Procedure OnCreateAtServer(Cancel, StandardProcessing)
    PublishedObjects = New Array;
    PublishedObjects.Add(Metadata.Catalogs.Products);
    PublishedObjects.Add(Metadata.Catalogs.Manufacturers);
    PublishedObjects.Add(Metadata.Catalogs.Warehouses);
    PublishedObjects.Add(Metadata.Documents.SupplierInvoice);
    PublishedObjects.Add(Metadata.Documents.SalesInvoice);
    PublishedObjects.Add(Metadata.AccumulationRegisters.ProductsInWarehouses);
    // Replaces the OData publication selection, not an additive operation.
    SetStandardODataInterfaceContent(PublishedObjects);
EndProcedure
