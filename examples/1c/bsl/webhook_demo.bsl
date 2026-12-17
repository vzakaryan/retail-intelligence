// LOCAL TEST ONLY. Common module: server, exported.
// Event subscription source: DocumentObject.SalesInvoice; event: Posting.
// WARNING: Posting can occur before commit; direct HTTP can report a rolled-back
// sale or block posting. Remove this subscription after testing.
// Production must queue an outbox record instead (see README).

Procedure SendSaleOnPosting(Source, Cancel, PostingMode) Export
    If Cancel Then
        Return;
    EndIf;

    Items = New Array;
    For Each Row In Source.Products Do
        Item = New Structure;
        Item.Insert("product_id", XMLString(Row.Product));
        Item.Insert("quantity", Row.Quantity);
        Item.Insert("unit_price", Row.Price);
        Item.Insert("amount", Row.Amount);
        Items.Add(Item);
    EndDo;

    Payload = New Structure;
    Payload.Insert("warehouse_id", XMLString(Source.Warehouse));
    Payload.Insert("items", Items);

    Event = New Structure;
    Event.Insert("event_id", String(New UUID));
    Event.Insert("source_id", "local-retail-test");
    Event.Insert("event_type", "sale.posting_demo");
    Event.Insert("document_id", XMLString(Source.Ref));
    Event.Insert("occurred_at", XMLString(CurrentUniversalDate()) + "Z");
    Event.Insert("payload", Payload);

    Writer = New JSONWriter;
    Writer.SetString();
    WriteJSON(Writer, Event);
    Body = Writer.Close();

    Try
        Connection = New HTTPConnection("127.0.0.1", 8000, , , , 5);
        Request = New HTTPRequest("/api/v1/integrations/1c/events");
        Request.Headers.Insert("Content-Type", "application/json; charset=utf-8");
        // Replace in your LOCAL test infobase only. Never commit a real token.
        Request.Headers.Insert("Authorization", "Bearer REPLACE_WITH_LOCAL_TEST_TOKEN");
        Request.SetBodyFromString(Body, TextEncoding.UTF8);
        Response = Connection.Post(Request);
        If Response.StatusCode < 200 Or Response.StatusCode >= 300 Then
            Message("RI demo webhook rejected: " + String(Response.StatusCode));
        Else
            Message("RI demo webhook sent");
        EndIf;
    Except
        // For demonstration only: don't reject the retail sale on a network error.
        Message("RI demo webhook failed: " + ErrorDescription());
    EndTry;
EndProcedure
