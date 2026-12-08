package com.serviceforge.data;

public class SupportNotFoundException extends RuntimeException {
    public SupportNotFoundException(String message) {
        super(message);
    }
}
